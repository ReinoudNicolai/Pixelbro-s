'use strict';
/* VOXEL QUEST v3 — physically based 3D creature game: basecamp + open-map expeditions + auto-play. Three.js r128. */
const $ = s => document.querySelector(s);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hex = c => parseInt(c.slice(1), 16);
const C = h => new THREE.Color(h).convertSRGBToLinear();      // sRGB hex -> linear working colour
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ---------- data ---------- */
const TYPES = {
  fire:  { col: '#ff7a2e', beats: 'leaf' },
  leaf:  { col: '#5cc84a', beats: 'water' },
  water: { col: '#3fa0ff', beats: 'fire' },
  volt:  { col: '#ffd21f', beats: 'water' },
  rock:  { col: '#b39a74', beats: 'volt' },
  ghost: { col: '#9a6cf0', beats: 'rock' }
};
const mult = (a, b) => TYPES[a].beats === b ? 1.5 : TYPES[b].beats === a ? 0.75 : 1;

const MON = {
  emberfox:  { name: 'Emberfox',  type: 'fire',  shape: 'quad',    c: [0xe8631c, 0xffd9a0], hp: 95,  atk: 15, spd: 2.8, rng: 1.7, ears: 1, tail: 1, skills: [{ name: 'Flame Burst', kind: 'aoe', mult: 1.8, cd: 7 }, { name: 'Fire Fang', kind: 'big', mult: 2.6, cd: 5 }, { name: 'Blaze Rush', kind: 'stun', mult: 1.0, cd: 11 }] },
  sproutle:  { name: 'Sproutle',  type: 'leaf',  shape: 'blob',    c: [0x5cb84a, 0xcdf19a], hp: 120, atk: 11, spd: 2.4, rng: 1.6, skills: [{ name: 'Soothing Spores', kind: 'heal', cd: 9 }, { name: 'Vine Whip', kind: 'big', mult: 2.4, cd: 5 }, { name: 'Bark Shield', kind: 'shield', cd: 12 }] },
  aquibble:  { name: 'Aquibble',  type: 'water', shape: 'blob',    c: [0x2f8cf0, 0xb6e4ff], hp: 105, atk: 14, spd: 2.5, rng: 4.5, skills: [{ name: 'Aqua Jet', kind: 'big', mult: 3.2, cd: 6 }, { name: 'Tidal Wave', kind: 'aoe', mult: 1.6, cd: 8 }, { name: 'Bubble Shield', kind: 'shield', cd: 12 }] },
  zapbit:    { name: 'Zapbit',    type: 'volt',  shape: 'quad',    c: [0xf2c21a, 0x6b4310], hp: 80,  atk: 17, spd: 3.1, rng: 4.5, ears: 2, tail: 1, skills: [{ name: 'Chain Bolt', kind: 'aoe', mult: 1.5, cd: 6 }, { name: 'Thunder Fang', kind: 'big', mult: 3.0, cd: 5 }, { name: 'Static Field', kind: 'stun', mult: 0.8, cd: 11 }] },
  stonk:     { name: 'Stonk',     type: 'rock',  shape: 'biped',   c: [0x9a8a72, 0x5e5240], hp: 170, atk: 13, spd: 2.0, rng: 1.8, size: 1.15, skills: [{ name: 'War Cry', kind: 'rally', cd: 10 }, { name: 'Boulder Throw', kind: 'big', mult: 2.8, cd: 6 }, { name: 'Quake', kind: 'stun', mult: 1.2, cd: 11 }] },
  gloomy:    { name: 'Gloomy',    type: 'ghost', shape: 'floater', c: [0x8a5cd6, 0xe0c8ff], hp: 85,  atk: 16, spd: 2.6, rng: 4.8, skills: [{ name: 'Shadow Ball', kind: 'big', mult: 3.0, cd: 6 }, { name: 'Haunt', kind: 'stun', mult: 0.8, cd: 10 }, { name: 'Soul Drain', kind: 'aoe', mult: 1.5, cd: 8 }] },
  thornback: { name: 'Thornback', type: 'leaf',  shape: 'quad',    c: [0x3b8a3a, 0xe6d37a], hp: 130, atk: 14, spd: 2.3, rng: 1.7, tail: 1, plates: 1, skills: [{ name: 'Thorn Storm', kind: 'aoe', mult: 1.7, cd: 7 }, { name: 'Spike Charge', kind: 'big', mult: 2.8, cd: 6 }, { name: 'Leaf Guard', kind: 'shield', cd: 12 }] }
};
const ALL = Object.keys(MON);

const INGR = {
  red:    { col: '#ff5a4a', name: 'Red Mushroom', pool: ['emberfox', 'stonk'] },
  blue:   { col: '#4aa8ff', name: 'Blue Berry',   pool: ['aquibble', 'gloomy'] },
  green:  { col: '#5fd04a', name: 'Green Herb',   pool: ['sproutle', 'thornback'] },
  yellow: { col: '#ffd23f', name: 'Golden Nut',   pool: ['zapbit', 'zapbit', 'emberfox', 'gloomy'] }
};

const STAGES = [
  { name: 'Meadow Hollow',  lvl: 1,  pool: ['sproutle', 'thornback', 'aquibble'], sky: 0xcfe8ff, top: 0x4f93e6, sun: 0xfff0d0, g: [0x5f9d3f, 0x78b24a], path: 0xcdb88a, kind: 'oak',     leaf: 0x4f9a3a },
  { name: 'Ember Caves',    lvl: 3,  pool: ['emberfox', 'stonk', 'zapbit'],       sky: 0xffc9a0, top: 0x7a6aa8, sun: 0xffd2a0, g: [0x9a6a48, 0xb07a52], path: 0xe0b078, kind: 'oak',     leaf: 0xc4691f },
  { name: 'Gloom Marsh',    lvl: 5,  pool: ['gloomy', 'aquibble', 'thornback'],   sky: 0xb9aedc, top: 0x4a4080, sun: 0xd8c8ff, g: [0x4f7a52, 0x5e8a5a], path: 0x8a8868, kind: 'oak',     leaf: 0x3a5a48 },
  { name: 'Thunder Peaks',  lvl: 8,  pool: ['zapbit', 'stonk', 'emberfox'],       sky: 0xc9d8ec, top: 0x5a7aa8, sun: 0xf0f4ff, g: [0x8a97a6, 0xa2adbb], path: 0xd6dce6, kind: 'pine',    leaf: 0x2f6a55 },
  { name: 'Crystal Summit', lvl: 11, pool: ALL,                                    sky: 0xc2f6f2, top: 0x3aa6c8, sun: 0xf4ffff, g: [0x6fc9c0, 0x8ad8d0], path: 0xf2ffff, kind: 'crystal', leaf: 0x58b8c8 }
];
const CAMP_ENV = { sky: 0xcfe8ff, top: 0x4f93e6, sun: 0xfff0d0, fog: 0x3f7a38, fn: 8, ff: 62 };
const MAPW = 84, MAPH = 56, START_X = -MAPW / 2 + 6, BOSS_X = MAPW / 2 - 8, VS = 1.25;   // VS: visual size boost for creatures in expeditions

/* ---------- save ---------- */
const KEY = 'voxelquest_v1';
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.owned) return s; } catch (e) {}
  return {
    owned: { emberfox: { lvl: 1, xp: 0 }, sproutle: { lvl: 1, xp: 0 }, aquibble: { lvl: 1, xp: 0 } },
    team: ['emberfox', 'sproutle', 'aquibble'],
    ingr: { red: 6, blue: 6, green: 6, yellow: 6 },
    unlocked: 1
  };
}
const save = load();
if (save.qv !== 4) { save.q = 'auto'; save.qv = 4; }
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };
const xpNeed = lvl => 40 * lvl;
const statMul = lvl => 1 + 0.18 * (lvl - 1);

/* ---------- renderer, lights, sky ---------- */
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(C(0x3f7a38), 98, 150);
const ISO_EL = 0.62, ISO_L = 90;                               // isometric camera: fixed pitch, 45-degree yaw, orthographic
const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 1, 500);
let viewYaw = Math.PI / 4, viewYawT = Math.PI / 4, zoom = 1.1, zoomT = 1.1;
const focus = new THREE.Vector3(), focusT = new THREE.Vector3();
const viewH = () => Math.max(8.5, 12 / (innerWidth / innerHeight)) / zoom;
function updateCamera(dt) {
  const k = 1 - Math.exp(-dt * 8);
  focus.lerp(focusT, k); viewYaw += (viewYawT - viewYaw) * k; zoom += (zoomT - zoom) * k;
  const H = viewH(), a = innerWidth / innerHeight;
  if (Math.abs(camera.top - H) > 1e-4 || Math.abs(camera.right - H * a) > 1e-4) { camera.left = -H * a; camera.right = H * a; camera.top = H; camera.bottom = -H; camera.updateProjectionMatrix(); }
  const ce = Math.cos(ISO_EL) * ISO_L;
  camera.position.set(focus.x + Math.sin(viewYaw) * ce, focus.y + Math.sin(ISO_EL) * ISO_L, focus.z + Math.cos(viewYaw) * ce);
  camera.lookAt(focus); camera.updateMatrixWorld();
}

const hemi = new THREE.HemisphereLight(C(0xbcd8ff), C(0x6a7a44), 0.7);
scene.add(hemi);
const sun = new THREE.DirectionalLight(C(0xfff0d0), 1.35);
sun.position.set(10, 18, 7);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 22, bottom: -22, near: 1, far: 110 });
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; sun.shadow.radius = 3;
scene.add(sun); scene.add(sun.target);
const rim = new THREE.DirectionalLight(C(0x9ec8ff), 0.35); rim.position.set(-10, 6, -12); scene.add(rim);

const groundPlane = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshBasicMaterial({ color: C(0x3f7a38) }));
groundPlane.rotation.x = -Math.PI / 2; groundPlane.position.y = -7; scene.add(groundPlane);   // no skybox: the world fades into a ground-coloured haze
function setEnv(e) {
  const fh = e.fog !== undefined ? e.fog : new THREE.Color(e.g ? e.g[0] : 0x5f9d3f).offsetHSL(0, -0.08, -0.14).getHex();
  scene.fog.color.copy(C(fh)); groundPlane.material.color.copy(C(fh)); renderer.setClearColor(new THREE.Color(fh));
  if (document.body) document.body.style.background = '#' + new THREE.Color(fh).getHexString();
  scene.fog.near = ISO_L + (e.fn !== undefined ? e.fn : 6); scene.fog.far = ISO_L + (e.ff !== undefined ? e.ff : 58);
  hemi.color.copy(C(e.top).lerp(C(0xffffff), 0.5)); hemi.groundColor.copy(C(0x6a7a44)); sun.color.copy(C(e.sun));
}

/* ---------- procedural textures & materials ---------- */
function ctex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
  return t;
}
const blotch = (x, w, h, n, r0, r1, lo, hi, a) => {
  for (let i = 0; i < n; i++) {
    const v = lo + Math.random() * (hi - lo) | 0;
    x.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + a + ')';
    x.beginPath(); x.arc(Math.random() * w, Math.random() * h, r0 + Math.random() * (r1 - r0), 0, 6.3); x.fill();
  }
};
const noiseTex = ctex(256, 256, (x, w, h) => { x.fillStyle = '#e8e8e8'; x.fillRect(0, 0, w, h); blotch(x, w, h, 2600, 1, 6, 190, 255, 0.35); });
const furTex = ctex(256, 256, (x, w, h) => {
  x.fillStyle = '#ececec'; x.fillRect(0, 0, w, h); blotch(x, w, h, 900, 2, 8, 200, 255, 0.25);
  x.strokeStyle = 'rgba(150,150,150,.18)'; x.lineWidth = 1;
  for (let i = 0; i < 1800; i++) { const px = Math.random() * w, py = Math.random() * h; x.beginPath(); x.moveTo(px, py); x.lineTo(px + rnd(-2, 2), py + rnd(3, 9)); x.stroke(); }
});
const rockTex = ctex(256, 256, (x, w, h) => {
  x.fillStyle = '#dcdcdc'; x.fillRect(0, 0, w, h); blotch(x, w, h, 500, 6, 28, 150, 250, 0.28); blotch(x, w, h, 1500, 1, 4, 120, 230, 0.4);
  x.strokeStyle = 'rgba(70,70,70,.35)'; x.lineWidth = 1.2;
  for (let i = 0; i < 40; i++) { let px = Math.random() * w, py = Math.random() * h; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += rnd(-14, 14); py += rnd(-14, 14); x.lineTo(px, py); } x.stroke(); }
});
const woodTex = ctex(128, 256, (x, w, h) => {
  x.fillStyle = '#d8c0a0'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { const px = Math.random() * w, v = 150 + Math.random() * 90 | 0; x.strokeStyle = 'rgba(' + v + ',' + (v * 0.8 | 0) + ',' + (v * 0.6 | 0) + ',.5)'; x.lineWidth = rnd(1, 3); x.beginPath(); x.moveTo(px, 0); x.bezierCurveTo(px + rnd(-6, 6), h / 3, px + rnd(-6, 6), h * 2 / 3, px + rnd(-4, 4), h); x.stroke(); }
});
const fabricTex = ctex(128, 128, (x, w, h) => {
  for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#f4eadb' : '#d4493f'; x.fillRect(i * w / 8, 0, w / 8, h); }
  blotch(x, w, h, 900, 1, 3, 120, 255, 0.12);
});
function textTex(txt, w, h, bg, fg, font) {
  return ctex(w, h, (x, ww, hh) => {
    x.fillStyle = bg; x.fillRect(0, 0, ww, hh);
    for (let i = 0; i < 40; i++) { x.strokeStyle = 'rgba(80,50,20,.18)'; x.beginPath(); x.moveTo(0, Math.random() * hh); x.lineTo(ww, Math.random() * hh); x.stroke(); }
    x.fillStyle = fg; x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, ww / 2, hh / 2 + 3);
  });
}
const cloudTex = ctex(128, 128, (x, w, h) => {
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.5, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
});

const matCache = {};
function M(col, o = {}) {
  const k = col + '|' + (o.k || '');
  if (!matCache[k]) {
    const p = { color: C(col), roughness: 0.85, metalness: 0 };
    for (const q in o) if (q !== 'k' && q !== 'emissive') p[q] = o[q];
    if (o.emissive !== undefined) p.emissive = C(o.emissive);
    matCache[k] = new THREE.MeshStandardMaterial(p);
  }
  return matCache[k];
}
const furM = c => M(c, { k: 'fur', map: furTex, roughness: 0.95 });
const rockM = c => M(c, { k: 'rock', map: rockTex, roughness: 1, flatShading: true });
const barkM = M(0x6b4a2f, { k: 'bark', map: woodTex, roughness: 1 });
const EYE_W = M(0xfafafa, { k: 'eyew', roughness: 0.15 }), EYE_B = M(0x080808, { k: 'eyeb', roughness: 0.1 });
const EYE_S = M(0xffffff, { k: 'eyes', emissive: 0xffffff, emissiveIntensity: 1 }), NOSE = M(0x151010, { k: 'nose', roughness: 0.3 });

const SPH = new THREE.SphereGeometry(1, 22, 16), SPH_LO = new THREE.SphereGeometry(1, 8, 6);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 14), TCYL = new THREE.CylinderGeometry(0.62, 1, 1, 12);
const CON = new THREE.ConeGeometry(1, 1, 12), ICO = new THREE.IcosahedronGeometry(1, 1), BOX = new THREE.BoxGeometry(1, 1, 1);
function rockGeo(seed, det = 1) {
  const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = Math.sin(x * 3.1 + seed) * Math.cos(y * 2.7 + seed * 1.3) * Math.sin(z * 3.7 + seed * 0.7);
    const s = 1 + n * 0.22; p.setXYZ(i, x * s, y * s * 0.9, z * s);
  }
  g.computeVertexNormals(); return g;
}
const ROCKS = [1, 2.7, 4.1, 5.9, 8.3].map(s => rockGeo(s));
function mesh(g, geo, m, x, y, z, sx, sy, sz) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz);
  o.castShadow = true; o.receiveShadow = true; g.add(o); return o;
}
const ell = (g, m, x, y, z, rx, ry, rz) => mesh(g, SPH, m, x, y, z, rx, ry === undefined ? rx : ry, rz === undefined ? rx : rz);
function pivot(g, x, y, z) { const p = new THREE.Group(); p.position.set(x, y, z); g.add(p); return p; }
function rod(g, a, b, r, m) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length();
  const o = new THREE.Mesh(CYL, m); o.scale.set(r, len, r); o.position.copy(A).add(B).multiplyScalar(0.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); o.castShadow = true; o.receiveShadow = true; g.add(o); return o;
}

/* ---------- creatures (smooth PBR bodies) ---------- */
function eyes(g, y, z, sep, r) {
  [-1, 1].forEach(s => {
    ell(g, EYE_W, s * sep, y, z, r, r * 1.1, r * 0.8).castShadow = false;
    ell(g, EYE_B, s * sep, y, z + r * 0.5, r * 0.64, r * 0.74, r * 0.4).castShadow = false;
    ell(g, EYE_S, s * sep + r * 0.2, y + r * 0.28, z + r * 0.82, r * 0.2).castShadow = false;
  });
}
function leg(g, x, y, z, m, mp, len, r) {
  const p = pivot(g, x, y, z); mesh(p, TCYL, m, 0, -len / 2, 0, r, len, r); ell(p, mp, 0, -len, r * 0.6, r * 1.2, r * 0.8, r * 1.6); return p;
}
function buildMon(id) {
  const d = MON[id], A = furM(d.c[0]), B = furM(d.c[1]), g = new THREE.Group(), P = {}; g.userData.parts = P;
  if (d.shape === 'quad') {
    ell(g, A, 0, 0.9, -0.05, 0.5, 0.42, 0.85); ell(g, A, 0, 0.85, -0.55, 0.46, 0.42, 0.42); ell(g, B, 0, 0.78, 0.4, 0.36, 0.3, 0.4);
    ell(g, A, 0, 1.15, 0.6, 0.3, 0.32, 0.35); ell(g, A, 0, 1.32, 0.95, 0.4, 0.36, 0.4);
    ell(g, B, 0, 1.22, 1.3, 0.2, 0.16, 0.24); ell(g, NOSE, 0, 1.28, 1.52, 0.07, 0.06, 0.06);
    eyes(g, 1.4, 1.25, 0.2, 0.1);
    if (d.ears) [-1, 1].forEach(s => {
      const len = d.ears === 2 ? 0.8 : 0.52;
      const e = mesh(g, CON, A, s * 0.24, 1.7 + len * 0.3, 0.82, 0.17, len, 0.11); e.rotation.z = -s * 0.25;
      const i = mesh(g, CON, B, s * 0.24, 1.68 + len * 0.3, 0.87, 0.09, len * 0.75, 0.05); i.rotation.z = -s * 0.25;
      if (d.ears === 2) { const t = mesh(g, CON, M(0x1a1208, { k: 'tip' }), s * 0.3 + s * 0.09, 1.7 + len * 0.62, 0.82, 0.12, 0.3, 0.1); t.rotation.z = -s * 0.25; }
    });
    const tp = pivot(g, 0, 1.0, -0.95); tp.rotation.x = 0.5; P.tail = tp;
    ell(tp, A, 0, 0.1, -0.3, 0.19, 0.19, 0.42);
    if (id === 'emberfox') {
      ell(tp, M(0xff8a1a, { k: 'flame', emissive: 0xff5500, emissiveIntensity: 1.6, roughness: 0.4 }), 0, 0.28, -0.82, 0.22, 0.24, 0.42);
      ell(g, M(0xff8a1a, { k: 'flame', emissive: 0xff5500, emissiveIntensity: 1.6, roughness: 0.4 }), 0, 1.78, 0.7, 0.07, 0.12, 0.07);
    } else ell(tp, B, 0, 0.22, -0.78, 0.17, 0.17, 0.36);
    if (id === 'zapbit') {
      const cheek = M(0xe83a2a, { k: 'cheek', roughness: 0.6 });
      [-1, 1].forEach(s => ell(g, cheek, s * 0.31, 1.27, 1.12, 0.09, 0.09, 0.05));
      for (let i = 0; i < 3; i++) mesh(g, BOX, B, 0, 1.31 - i * 0.02, -0.15 - i * 0.28, 0.62 - i * 0.08, 0.05, 0.1).castShadow = false;
    }
    if (d.plates) for (let i = 0; i < 5; i++) { const pl = mesh(g, CON, B, 0, 1.38, -0.7 + i * 0.33, 0.14, 0.34 - i * 0.025, 0.14); pl.rotation.x = -0.3; }
    P.legs = [[-.3, .5], [.3, .5], [.3, -.5], [-.3, -.5]].map(p => leg(g, p[0], 0.66, p[1], B, B, 0.62, 0.1));
  } else if (d.shape === 'blob') {
    const shiny = id === 'aquibble';
    const BODY = shiny ? M(d.c[0], { k: 'water', roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.93 }) : A;
    ell(g, BODY, 0, 0.82, 0, 0.78, 0.7, 0.72); ell(g, B, 0, 0.66, 0.3, 0.55, 0.5, 0.5);
    eyes(g, 1.0, 0.58, 0.28, 0.15);
    ell(g, M(0x2a1010, { k: 'mouth' }), 0, 0.75, 0.72, 0.12, 0.03, 0.03);
    [-1, 1].forEach(s => ell(g, BODY, s * 0.8, 0.7, 0.1, 0.18, 0.2, 0.2));
    if (id === 'sproutle') {
      mesh(g, TCYL, M(0x3f8a38, { k: 'stem' }), 0, 1.6, 0, 0.07, 0.35, 0.07);
      const leaf = M(0x4cb040, { k: 'leaf', roughness: 0.6, side: THREE.DoubleSide });
      [-1, 1].forEach(s => { const l = ell(g, leaf, s * 0.35, 1.85, 0, 0.45, 0.05, 0.22); l.rotation.z = s * 0.5; });
      ell(g, M(0xff7aa8, { k: 'bud', roughness: 0.5 }), 0, 1.95, 0, 0.14);
    } else {
      ell(g, B, 0, 1.55, -0.3, 0.05, 0.4, 0.34); ell(g, B, 0, 0.7, -0.78, 0.05, 0.3, 0.3);
      for (let i = 0; i < 3; i++) ell(g, EYE_S, rnd(-.4, .4), 1.15 + i * 0.18, 0.55 + rnd(0, .1), 0.05);
    }
    P.legs = [-.38, .38].map(x => { const p = pivot(g, x, 0.2, 0.25); ell(p, B, 0, -0.1, 0.05, 0.22, 0.14, 0.3); return p; });
  } else if (d.shape === 'biped') {
    const RA = rockM(d.c[0]), RB = rockM(d.c[1]), glow = M(0xff9a30, { k: 'eyeglow', emissive: 0xff7a10, emissiveIntensity: 2 });
    const moss = M(0x4a7a3a, { k: 'moss', roughness: 1 });
    P.legs = [-.38, .38].map(x => { const p = pivot(g, x, 0.9, 0); mesh(p, ROCKS[1], RB, 0, -0.45, 0, 0.3, 0.5, 0.32); mesh(p, ROCKS[2], RA, 0, -0.85, 0.08, 0.34, 0.2, 0.42); return p; });
    mesh(g, ROCKS[0], RA, 0, 1.55, 0, 0.8, 0.72, 0.58);
    mesh(g, ROCKS[3], RB, 0, 1.2, 0.1, 0.55, 0.35, 0.45);
    mesh(g, ROCKS[4], RA, 0, 2.3, 0.1, 0.44, 0.38, 0.4);
    [-1, 1].forEach(s => ell(g, glow, s * 0.17, 2.32, 0.46, 0.07, 0.05, 0.04));
    ell(g, moss, -0.45, 2.1, 0.15, 0.35, 0.12, 0.3); ell(g, moss, 0.25, 2.6, -0.05, 0.22, 0.08, 0.2);
    for (let i = 0; i < 3; i++) { const cr = mesh(g, CON, M(d.c[1], { k: 'crystal', roughness: 0.2, emissive: 0x553322, emissiveIntensity: 0.4 }), -0.3 + i * 0.3, 2.35, -0.4, 0.1, 0.5 + i % 2 * 0.2, 0.1); cr.rotation.x = -0.5; }
    P.arms = [-1, 1].map(s => { const p = pivot(g, s * 0.95, 1.95, 0); mesh(p, ROCKS[2], RA, 0, 0, 0, 0.36, 0.3, 0.34); mesh(p, ROCKS[1], RB, 0, -0.55, 0.05, 0.28, 0.5, 0.28); mesh(p, ROCKS[4], RA, 0, -1.1, 0.05, 0.36, 0.3, 0.36); return p; });
  } else {
    const GHOST = M(d.c[0], { k: 'ghost', transparent: true, opacity: 0.9, emissive: d.c[0], emissiveIntensity: 0.3, roughness: 0.35 });
    const GB = M(d.c[1], { k: 'ghostb', transparent: true, opacity: 0.9, emissive: d.c[1], emissiveIntensity: 0.4, roughness: 0.4 });
    ell(g, GHOST, 0, 1.55, 0, 0.62, 0.7, 0.56); ell(g, GHOST, 0, 0.95, 0, 0.5, 0.5, 0.45);
    [-1, 1].forEach(s => { const h = mesh(g, CON, GB, s * 0.36, 2.3, 0, 0.12, 0.42, 0.12); h.rotation.z = -s * 0.3; });
    const gl = M(0xffffff, { k: 'ghosteye', emissive: 0xfff2b0, emissiveIntensity: 1.6, roughness: 0.3 });
    [-1, 1].forEach(s => { ell(g, gl, s * 0.27, 1.65, 0.46, 0.15, 0.2, 0.08); ell(g, EYE_B, s * 0.27, 1.65, 0.53, 0.07, 0.1, 0.04); });
    ell(g, M(0x1a0a2a, { k: 'gmouth' }), 0, 1.3, 0.5, 0.2, 0.09, 0.05);
    P.legs = [-.3, 0, .3].map((x, i) => { const p = pivot(g, x, 0.9, 0); ell(p, GHOST, 0, -0.3, 0, 0.2, 0.42 - Math.abs(x) * 0.3, 0.2); return p; });
    P.arms = [-1, 1].map(s => { const p = pivot(g, s * 0.62, 1.5, 0.1); ell(p, GB, 0, -0.25, 0.1, 0.14, 0.3, 0.14); return p; });
  }
  return g;
}

/* ---------- portraits ---------- */
const portraits = {};
function makePortraits() {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(128, 128); r.outputEncoding = THREE.sRGBEncoding; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.1;
  const s = new THREE.Scene();
  s.add(new THREE.HemisphereLight(C(0xdde8ff), C(0x667744), 0.9));
  const dl = new THREE.DirectionalLight(C(0xfff0d8), 1.5); dl.position.set(3, 5, 4); s.add(dl);
  const cam = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
  cam.position.set(2.6, 2.2, 3.6); cam.lookAt(0, 1.05, 0);
  ALL.forEach(id => {
    const m = buildMon(id); m.scale.setScalar(MON[id].size || 1); s.add(m);
    r.render(s, cam); portraits[id] = r.domElement.toDataURL('image/png'); s.remove(m);
  });
  r.dispose();
}

/* ---------- audio ---------- */
let actx;
function beep(f = 440, t = 0.08, type = 'square', v = 0.04, slide = 0) {
  if (save.mute) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.value = f; if (slide) o.frequency.linearRampToValueAtTime(f + slide, actx.currentTime + t);
    g.gain.value = v; g.gain.linearRampToValueAtTime(0, actx.currentTime + t);
    o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + t);
  } catch (e) {}
}

/* ---------- terrain & flora ---------- */
const TMP = new THREE.Color(), TMP2 = new THREE.Color();
function makeTerrain(w, h, res, hf, cf) {
  const geo = new THREE.PlaneGeometry(w, h, Math.round(w / res), Math.round(h / res)); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, n = pos.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) pos.setY(i, hf(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  const nor = geo.attributes.normal;
  for (let i = 0; i < n; i++) { cf(pos.getX(i), pos.getY(i), pos.getZ(i), nor.getY(i), TMP); TMP.convertSRGBToLinear(); col[i * 3] = TMP.r; col[i * 3 + 1] = TMP.g; col[i * 3 + 2] = TMP.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const tex = noiseTex.clone(); tex.needsUpdate = true; tex.repeat.set(w / 3, h / 3);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: tex, roughness: 1 }));
  m.receiveShadow = true; m.userData.geo = geo; return m;
}
const hash2 = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
const wob = (x, z) => 0.5 + 0.5 * Math.sin(x * 0.8 + Math.cos(z * 0.7) * 2) * Math.cos(z * 0.55 + Math.sin(x * 0.4));
function segDist(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

const grassU = { uTime: { value: 0 } };
const GRASS_GEO = (() => {
  const g = new THREE.ConeGeometry(0.08, 1, 3, 1, true); g.translate(0, 0.5, 0);
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const v = 0.4 + p.getY(i) * 0.8; c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = v; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
})();
const grassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.9 });
grassMat.onBeforeCompile = sh => {
  sh.uniforms.uTime = grassU.uTime;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nvec4 ip = instanceMatrix * vec4(0.,0.,0.,1.);\ntransformed.x += sin(uTime*1.7 + ip.x*0.6 + ip.z*0.4) * position.y * 0.3;\ntransformed.z += cos(uTime*1.3 + ip.z*0.5) * position.y * 0.16;\n#endif');
};
function scatter(geo, mat, n, hf, ok, colorFn, scaleFn, tiltOK) {
  const im = new THREE.InstancedMesh(geo, mat, n); im.frustumCulled = false;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pv = new THREE.Vector3(), sv = new THREE.Vector3(), col = new THREE.Color();
  let i = 0, tries = 0;
  while (i < n && tries++ < n * 6) {
    const p = ok(); if (!p) continue;
    pv.set(p[0], hf(p[0], p[1]), p[1]); e.set(tiltOK ? rnd(-0.15, 0.15) : 0, rnd(0, 6.3), tiltOK ? rnd(-0.15, 0.15) : 0); q.setFromEuler(e);
    scaleFn(sv); m4.compose(pv, q, sv); im.setMatrixAt(i, m4); colorFn(col); col.convertSRGBToLinear(); im.setColorAt(i, col); i++;
  }
  im.count = i; return im;
}
function grassPatch(n, hf, ok, base) {
  const im = scatter(GRASS_GEO, grassMat, n, hf, ok, c => c.setHex(base).offsetHSL(rnd(-0.03, 0.03), rnd(-0.1, 0.1), rnd(-0.06, 0.1)), s => s.set(rnd(0.8, 1.5), rnd(0.4, 1.05), rnd(0.8, 1.5)), true);
  im.receiveShadow = true; return im;
}
function flowerPatch(n, hf, ok, palette) {
  const stem = new THREE.CylinderGeometry(0.012, 0.016, 1, 4); stem.translate(0, 0.5, 0);
  const s = scatter(stem, M(0x3a7a2a, { k: 'stem2' }), n, hf, ok, c => c.setHex(0xffffff), v => v.set(1, rnd(0.3, 0.5), 1), false);
  const pts = []; const tmp = new THREE.Matrix4(), pv = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  const heads = new THREE.InstancedMesh(SPH_LO, M(0xffffff, { k: 'petal', roughness: 0.6 }), s.count); heads.frustumCulled = false; const col = new THREE.Color();
  for (let i = 0; i < s.count; i++) {
    s.getMatrixAt(i, tmp); tmp.decompose(pv, q, sc); pv.y += sc.y; sc.setScalar(rnd(0.06, 0.1)); tmp.compose(pv, q, sc); heads.setMatrixAt(i, tmp);
    col.setHex(pick(palette)).convertSRGBToLinear(); heads.setColorAt(i, col);
  }
  const g = new THREE.Group(); g.add(s); g.add(heads); return g;
}
function buildForest(list, kind, leafHex, noShadow) {
  const g = new THREE.Group(), n = list.length; if (!n) return g;
  const defs = {
    oak:  [[0, 2.7, 0, 1.35, 1.1], [0.7, 2.2, 0.35, 0.95, 0.8], [-0.6, 2.3, -0.45, 1.05, 0.85], [0.05, 3.5, -0.1, 0.95, 0.8]],
    pine: [[0, 1.6, 0, 1.3, 1.9], [0, 2.6, 0, 1.0, 1.7], [0, 3.5, 0, 0.75, 1.5], [0, 4.3, 0, 0.5, 1.3]],
    crystal: [[0, 1.2, 0, 0.5, 2.4], [0.5, 0.8, 0.3, 0.35, 1.6], [-0.4, 0.7, -0.3, 0.4, 1.4], [0.1, 0.6, 0.55, 0.3, 1.1]]
  }[kind];
  const geo = kind === 'oak' ? ICO : CON;
  const fm = kind === 'crystal' ? M(0xffffff, { k: 'cryst', roughness: 0.12, metalness: 0.15, emissive: 0x2a8aa8, emissiveIntensity: 0.7, transparent: true, opacity: 0.92, flatShading: true })
    : M(0xffffff, { k: 'fol', roughness: 0.9, flatShading: true, map: noiseTex });
  const fol = new THREE.InstancedMesh(geo, fm, n * defs.length); fol.castShadow = !noShadow; fol.receiveShadow = true; fol.frustumCulled = false;
  const tr = kind === 'crystal' ? null : new THREE.InstancedMesh(TCYL, barkM, n);
  if (tr) { tr.castShadow = !noShadow; tr.receiveShadow = true; tr.frustumCulled = false; }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pv = new THREE.Vector3(), sv = new THREE.Vector3(), col = new THREE.Color();
  list.forEach(([x, y, z, s], i) => {
    if (tr) { pv.set(x, y + 1.3 * s, z); q.identity(); sv.set(0.3 * s, 2.7 * s * (kind === 'pine' ? 0.9 : 1), 0.3 * s); m4.compose(pv, q, sv); tr.setMatrixAt(i, m4); }
    const yaw = rnd(0, 6.3), shade = rnd(-0.06, 0.06);
    defs.forEach((b, j) => {
      const ox = b[0] * Math.cos(yaw) - b[2] * Math.sin(yaw), oz = b[0] * Math.sin(yaw) + b[2] * Math.cos(yaw);
      pv.set(x + ox * s, y + b[1] * s, z + oz * s);
      if (kind === 'oak') { e.set(rnd(0, 3), rnd(0, 6), rnd(0, 3)); sv.set(b[3] * s, b[4] * s, b[3] * s); }
      else if (kind === 'pine') { e.set(0, yaw, 0); sv.set(b[3] * s, b[4] * s, b[3] * s); }
      else { e.set(rnd(-0.4, 0.4), yaw, rnd(-0.4, 0.4)); sv.set(b[3] * s * 0.7, b[4] * s, b[3] * s * 0.7); }
      q.setFromEuler(e); m4.compose(pv, q, sv); fol.setMatrixAt(i * defs.length + j, m4);
      if (kind === 'oak') col.setHex(leafHex).offsetHSL(rnd(-0.02, 0.02), rnd(-0.05, 0.05), shade + j * 0.015);
      else if (kind === 'pine') col.setHex(j >= 2 && leafHex === 0x2f6a55 ? 0xeaf2fb : leafHex).offsetHSL(0, 0, shade);
      else col.setHex(pick([0x58e0f0, 0x8a7cff, 0xa8f0ff, 0x7ee0d0]));
      col.convertSRGBToLinear(); fol.setColorAt(i * defs.length + j, col);
    });
  });
  g.add(fol); if (tr) g.add(tr); return g;
}
function addRock(g, x, y, z, s, mossy) {
  const rk = new THREE.Mesh(pick(ROCKS), rockM(pick([0x8a8a86, 0x9a968c, 0x7a7872])));
  rk.position.set(x, y + s * 0.3, z); rk.scale.set(s * rnd(0.9, 1.3), s * rnd(0.7, 1), s * rnd(0.9, 1.3)); rk.rotation.y = rnd(0, 6);
  rk.castShadow = true; rk.receiveShadow = true; g.add(rk);
  if (mossy) ell(g, M(0x4a7a3a, { k: 'moss', roughness: 1 }), x, y + s * 0.75, z, s * 0.5, s * 0.1, s * 0.45);
}
function mushroom(g, x, y, z, s) {
  mesh(g, TCYL, M(0xf2e8d0, { k: 'mstem' }), x, y + 0.12 * s, z, 0.06 * s, 0.24 * s, 0.06 * s);
  const cap = ell(g, M(0xd8362a, { k: 'mcap', roughness: 0.5 }), x, y + 0.26 * s, z, 0.17 * s, 0.1 * s, 0.17 * s);
  for (let i = 0; i < 4; i++) ell(g, M(0xffffff, { k: 'mdot' }), x + rnd(-0.1, 0.1) * s, y + 0.32 * s, z + rnd(-0.1, 0.1) * s, 0.025 * s, 0.015 * s, 0.025 * s);
}
function waterMesh(x, y, z, r) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshStandardMaterial({ color: C(0x3a84ac), roughness: 0.06, metalness: 0.25, transparent: true, opacity: 0.82 }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; return m;
}
function lilies(g, cx, cy, cz, r, n) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.3), d = rnd(0.2, r * 0.8), p = new THREE.Mesh(new THREE.CircleGeometry(rnd(0.15, 0.3), 10), new THREE.MeshStandardMaterial({ color: C(0x3f8a3a), roughness: 0.6, side: THREE.DoubleSide }));
    p.rotation.x = -Math.PI / 2; p.position.set(cx + Math.cos(a) * d, cy + 0.02, cz + Math.sin(a) * d); g.add(p);
  }
}

/* ---------- sky clouds, motes ---------- */
const cloudGroup = new THREE.Group(); cloudGroup.visible = false;
const MOTE_N = 160, motePos = new Float32Array(MOTE_N * 3), moteV = [];
for (let i = 0; i < MOTE_N; i++) { motePos[i * 3] = rnd(-16, 16); motePos[i * 3 + 1] = rnd(0.3, 5); motePos[i * 3 + 2] = rnd(-12, 12); moteV.push([rnd(-0.2, 0.2), rnd(0.05, 0.25), rnd(-0.2, 0.2)]); }
const moteGeo = new THREE.BufferGeometry(); moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({ color: C(0xfff2a8), size: 0.14, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
motes.frustumCulled = false; scene.add(motes);
const moteC = new THREE.Vector3();

/* ---------- shared fx ---------- */
const overlay = $('#overlay');
let units = [], fx = [], projectiles = [];
const _pv = new THREE.Vector3(), SCR = [0, 0, 0];
const worldToScreen = (x, y, z) => { _pv.set(x, y, z).project(camera); SCR[0] = (_pv.x * 0.5 + 0.5) * innerWidth; SCR[1] = (-_pv.y * 0.5 + 0.5) * innerHeight; SCR[2] = _pv.z; return SCR; };
let dmgCount = 0;
const fxMats = {};
const fxMat = (col, op) => { const k = col + '|' + (op || 1); return fxMats[k] || (fxMats[k] = new THREE.MeshBasicMaterial({ color: C(col), transparent: !!op && op < 1, opacity: op || 1 })); };
function floatNum(u, text, cls) {
  if (dmgCount > 22) return; dmgCount++;
  const [sx, sy] = worldToScreen(u.mesh.position.x + rnd(-.3, .3), u.mesh.position.y + u.h + 0.5, u.mesh.position.z);
  const e = document.createElement('div'); e.className = 'dmg ' + (cls || '') + (u.team ? '' : ' foe');
  e.textContent = text; e.style.left = sx + 'px'; e.style.top = sy + 'px'; overlay.appendChild(e);
  setTimeout(() => { e.remove(); dmgCount--; }, 900);
}
function burst(pos, color, n = 14, up = 4, dy = 1) {
  if (fx.length > 350) return;
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(SPH_LO, fxMat(color));
    m.scale.setScalar(rnd(0.07, 0.17)); m.position.copy(pos); m.position.y += dy; scene.add(m);
    fx.push({ m, v: new THREE.Vector3(rnd(-3, 3), rnd(1, up), rnd(-3, 3)), life: rnd(0.4, 0.8), t: 0 });
  }
}
function ring(pos, color, size = 5) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.9, 40), new THREE.MeshBasicMaterial({ color: C(color), transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(pos.x, groundH(pos.x, pos.z) + 0.12, pos.z); scene.add(m);
  fx.push({ m, ring: true, size, life: 0.55, t: 0 });
}
function updateFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i]; f.t += dt; const k = f.t / f.life;
    if (f.ring) { f.m.scale.setScalar(1 + k * f.size); f.m.material.opacity = 0.9 * (1 - k); }
    else { f.v.y -= (f.grav === undefined ? 14 : f.grav) * dt; f.m.position.addScaledVector(f.v, dt); f.m.scale.multiplyScalar(0.97); }
    if (k >= 1) { scene.remove(f.m); if (f.ring) f.m.material.dispose(); fx.splice(i, 1); }
  }
}
function toast(id, title, text) {
  const t = $('#toast');
  t.innerHTML = '<div class="card"><img src="' + portraits[id] + '"><div class="t"><h3>' + title + '</h3><small>' + text + '</small></div></div>';
  t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => t.hidden = true, 4500);
}

/* ================= BASECAMP ================= */
let state = 'camp';          // camp | run | end
const campGroup = new THREE.Group(); scene.add(campGroup);
const CAMP = { pot: [0, 0], tent: [-8, -4], sign: [8.5, -3], pond: [6.5, 5.2] };
const CAMP_BLOCK = [[2.5, -8.2, 2.4], [-4.8, -8, 2.8], [-11.2, 0, 2.3], [-5.8, 6.4, 3.1], [4.2, 3.6, 2], [11.2, -1.6, 1.9]];
function campH(x, z) {
  const e = Math.sqrt((x / 15) ** 2 + (z / 11) ** 2);                       // 1 = edge of the flat clearing
  const back = 0.4 + 0.6 * smooth(-4, 12, (-x - z) * 0.7071);                              // hills are higher behind and at the sides
  let y = smooth(0.95, 2.3, e) * back * (3.0 + Math.sin(x * 0.11 + 1) * Math.cos(z * 0.13) * 2.2 + Math.sin(x * 0.31) * Math.sin(z * 0.27) * 0.8);
  y += (Math.sin(x * 0.4) * Math.cos(z * 0.5) * 0.08 + Math.sin(x * 0.9 + z * 0.7) * 0.03) * smooth(0.25, 0.8, e);
  const pd = Math.hypot(x - CAMP.pond[0], z - CAMP.pond[1]); if (pd < 2.9) y -= Math.pow(1 - pd / 2.9, 0.7) * 0.6;
  const ox = Math.max(0, Math.abs(x) - 46), oz = Math.max(0, Math.abs(z) - 36); y -= (ox + oz) * 0.9;
  return y;
}
const groundH = (x, z) => state === 'camp' ? campH(x, z) : mapH(x, z);
let potShake, stewMat, flames = [], fireLight, lanternLight, butterflies = [], bubbles = [];
const STEW_Y = 1.95;
function buildCampWorld() {
  const g = campGroup;
  g.add(makeTerrain(110, 90, 0.8, campH, (x, y, z, ny, c) => {
    const e = Math.sqrt((x / 15) ** 2 + (z / 11) ** 2);
    c.setHex(0x5f9d3f).lerp(TMP2.setHex(0x7cb64a), wob(x, z)).offsetHSL(0, 0, (hash2(x, z) - 0.5) * 0.05);
    c.lerp(TMP2.setHex(0x3f7a38), smooth(1.0, 1.9, e) * 0.75);
    const pd = Math.hypot(x, z); if (pd < 3.8) c.lerp(TMP2.setHex(0x9a7b55), smooth(3.8, 2.4, pd));
    const pa = Math.min(segDist(x, z, 0, 0, CAMP.tent[0], CAMP.tent[1]), segDist(x, z, 0, 0, CAMP.sign[0], CAMP.sign[1]));
    if (pa < 1.2) c.lerp(TMP2.setHex(0xa88a62), smooth(1.2, 0.5, pa) * 0.9);
    const pp = Math.hypot(x - CAMP.pond[0], z - CAMP.pond[1]); if (pp < 3.4 && pp > 2) c.lerp(TMP2.setHex(0xc9b685), smooth(3.4, 2.6, pp) * 0.8); if (pp < 2.2) c.setHex(0x6a5a40);
    if (ny < 0.82) c.lerp(TMP2.setHex(0x7b6a55), clamp((0.92 - ny) * 3, 0, 1));
  }));
  // fire pit: stones, logs, flames, tripod, cauldron
  const fire = new THREE.Group(); g.add(fire);
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; addRock(fire, Math.cos(a) * 1.5, 0.05, Math.sin(a) * 1.5, rnd(0.28, 0.4)); }
  for (let i = 0; i < 4; i++) { const l = mesh(fire, CYL, barkM, 0, 0.2, 0, 0.13, 1.7, 0.13); l.rotation.z = Math.PI / 2; l.rotation.y = i * 0.8; l.position.y = 0.2 + (i % 2) * 0.12; }
  const fm = [new THREE.MeshBasicMaterial({ color: C(0xff6a10), transparent: true, opacity: 0.85, depthWrite: false }), new THREE.MeshBasicMaterial({ color: C(0xffc030), transparent: true, opacity: 0.9, depthWrite: false })];
  for (let i = 0; i < 8; i++) { const f = new THREE.Mesh(CON, fm[i % 2]); f.position.set(rnd(-0.5, 0.5), 0.5, rnd(-0.5, 0.5)); f.userData.ph = rnd(0, 6); fire.add(f); flames.push(f); }
  const iron = M(0x2a2a30, { k: 'iron', metalness: 0.8, roughness: 0.4, side: THREE.DoubleSide });
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.3; rod(g, [Math.cos(a) * 2.1, 0, Math.sin(a) * 2.1], [0, 3.7, 0], 0.07, barkM); }
  rod(g, [0, 3.7, 0], [0, 2.95, 0], 0.025, iron);
  potShake = pivot(g, 0, 1.0, 0);
  const pts = [[0.01, 0], [0.5, 0.03], [0.76, 0.3], [0.86, 0.75], [0.8, 1.0], [0.88, 1.06], [0.8, 1.1], [0.72, 1.0], [0.77, 0.75], [0.66, 0.34], [0.44, 0.11], [0.01, 0.09]].map(p => new THREE.Vector2(p[0], p[1]));
  const cauldron = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), iron); cauldron.castShadow = true; cauldron.receiveShadow = true; potShake.add(cauldron);
  stewMat = new THREE.MeshStandardMaterial({ color: C(0xc89a5a), roughness: 0.25, metalness: 0.05 });
  const stew = new THREE.Mesh(new THREE.CircleGeometry(0.76, 28), stewMat); stew.rotation.x = -Math.PI / 2; stew.position.y = 0.93; potShake.add(stew);
  const hd = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.035, 6, 20, Math.PI), iron); hd.position.y = 1.05; hd.castShadow = true; potShake.add(hd);
  for (let i = 0; i < 6; i++) { const b = ell(potShake, M(0xffffff, { k: 'bub', roughness: 0.1, transparent: true, opacity: 0.6 }), rnd(-0.5, 0.5), 0.95, rnd(-0.5, 0.5), 0.07); b.userData.ph = rnd(0, 6); b.castShadow = false; bubbles.push(b); }
  fireLight = new THREE.PointLight(C(0xff8c3a), 1.6, 18, 2); fireLight.position.set(0, 1.3, 0); g.add(fireLight);
  // tent
  const tent = new THREE.Group(), fab = new THREE.MeshStandardMaterial({ map: fabricTex, roughness: 0.95, side: THREE.DoubleSide });
  [-1, 1].forEach(s => {
    const pv = pivot(tent, s * 0.75, 1.1, 0); pv.rotation.z = s * 0.6;
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 2.7), fab); pl.rotation.y = Math.PI / 2; pl.castShadow = true; pl.receiveShadow = true; pv.add(pl);
  });
  const gable = new THREE.Shape(); gable.moveTo(-1.5, 0); gable.lineTo(1.5, 0); gable.lineTo(0, 2.25); gable.closePath();
  [1.85, -1.85].forEach((z, i) => { const gm = new THREE.Mesh(new THREE.ShapeGeometry(gable), new THREE.MeshStandardMaterial({ color: C(i ? 0xd8c8a8 : 0x24222a), roughness: 1, side: THREE.DoubleSide })); gm.position.set(0, 0.02, z); tent.add(gm); });
  rod(tent, [0, 2.3, 1.9], [0, 2.3, -1.9], 0.07, barkM); rod(tent, [0, 0, 1.9], [0, 2.3, 1.9], 0.07, barkM); rod(tent, [0, 0, -1.9], [0, 2.3, -1.9], 0.07, barkM);
  mesh(tent, BOX, M(0x3a3a30, { k: 'sheet', roughness: 1 }), 0, 0.02, 0, 3.4, 0.03, 4.2);
  mesh(tent, BOX, M(0x8a5a2a, { k: 'crate', map: woodTex }), 1.9, 0.35, 2.4, 0.8, 0.7, 0.8); mesh(tent, CYL, M(0x7a4a22, { k: 'barrel', map: woodTex }), -2.0, 0.55, 2.4, 0.5, 1.1, 0.5);
  tent.position.set(CAMP.tent[0], campH(CAMP.tent[0], CAMP.tent[1]), CAMP.tent[1]); tent.rotation.y = 0.785; g.add(tent);
  // signpost
  const sg = new THREE.Group();
  mesh(sg, CYL, barkM, 0, 1.6, 0, 0.14, 3.2, 0.14);
  const plank = mesh(sg, BOX, M(0xd8b078, { k: 'plank', map: woodTex }), 0.85, 2.7, 0, 2.3, 0.6, 0.1); plank.rotation.y = -0.12;
  const txt = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.5), new THREE.MeshStandardMaterial({ map: textTex('EXPEDITIONS ➜', 256, 64, '#d8b078', '#3a2210', 'bold 30px Georgia'), roughness: 0.9 })); txt.position.set(0, 0, 0.061); plank.add(txt); txt.scale.set(1 / 2.3, 1 / 0.6, 1);
  const p2 = mesh(sg, BOX, M(0xc8a068, { k: 'plank2', map: woodTex }), -0.55, 2.0, 0, 1.5, 0.45, 0.1); p2.rotation.y = 0.15;
  rod(sg, [0.1, 3.1, 0], [-0.9, 3.1, 0.4], 0.04, barkM);
  const lant = ell(sg, M(0xffd890, { k: 'lantern', emissive: 0xffb040, emissiveIntensity: 2 }), -0.9, 2.85, 0.4, 0.17, 0.22, 0.17);
  lanternLight = new THREE.PointLight(C(0xffc070), 0.9, 10, 2); lanternLight.position.set(-0.9, 2.85, 0.4); sg.add(lanternLight);
  sg.position.set(CAMP.sign[0], campH(CAMP.sign[0], CAMP.sign[1]), CAMP.sign[1]); sg.rotation.y = 0.785; g.add(sg);
  // benches, pond
  [[-3.4, 2.6, 0.4], [3.6, 2.8, -0.4]].forEach(b => { const l = mesh(g, CYL, barkM, b[0], 0.3, b[1], 0.3, 2.4, 0.3); l.rotation.z = Math.PI / 2; l.rotation.y = b[2]; });
  g.add(waterMesh(CAMP.pond[0], -0.2, CAMP.pond[1], 2.6)); lilies(g, CAMP.pond[0], -0.2, CAMP.pond[1], 2.4, 7);
  for (let i = 0; i < 12; i++) { const a = rnd(0, 6.3), r = rnd(2.4, 3.1); rod(g, [CAMP.pond[0] + Math.cos(a) * r, -0.3, CAMP.pond[1] + Math.sin(a) * r], [CAMP.pond[0] + Math.cos(a) * r, rnd(0.6, 1.1), CAMP.pond[1] + Math.sin(a) * r], 0.02, M(0x4a7a30, { k: 'reed' })); }
  for (let i = 0; i < 14; i++) addRock(g, CAMP.pond[0] + Math.cos(i) * rnd(2.8, 3.4), -0.05, CAMP.pond[1] + Math.sin(i) * rnd(2.8, 3.4), rnd(0.2, 0.45), true);
  // surroundings: forest on gentle hills, rocks, mushrooms, fence, stepping stones, ingredient baskets, far mountains
  const inView = (x, z) => (x + z) * 0.7071 > 5.5;
  const trees = [];
  for (let i = 0; i < 220; i++) {
    const a = rnd(0, 6.283), r = rnd(1.08, 2.6), x = Math.cos(a) * 15 * r, z = Math.sin(a) * 11 * r;
    if (inView(x, z) || Math.hypot(x - CAMP.pond[0], z - CAMP.pond[1]) < 4.5) continue;
    trees.push([x, campH(x, z) - 0.08, z, rnd(0.9, 1.7) * (r > 1.8 ? 1.25 : 1)]);
  }
  g.add(buildForest(trees, 'oak', 0x4f9a3a));
  for (let i = 0; i < 26; i++) { const a = rnd(0, 6.283), r = rnd(0.95, 1.7), x = Math.cos(a) * 15 * r, z = Math.sin(a) * 11 * r; if (inView(x, z)) continue; addRock(g, x, campH(x, z) - 0.1, z, rnd(0.5, 1.4), Math.random() < 0.5); }
  for (let i = 0; i < 18; i++) { const a = rnd(0, 6.283), r = rnd(0.45, 1.1), x = Math.cos(a) * 15 * r, z = Math.sin(a) * 11 * r; if (Math.hypot(x, z) > 4.5 && Math.hypot(x - CAMP.pond[0], z - CAMP.pond[1]) > 3.6) mushroom(g, x, campH(x, z), z, rnd(0.8, 1.6)); }
  const postM = M(0x7a5a38, { k: 'post', map: woodTex }); let prev = null;
  for (let i = 0; i <= 15; i++) {
    const a = Math.PI * (0.8 + i * 0.06), x = Math.cos(a) * 15.5, z = Math.sin(a) * 11.5, y = campH(x, z);
    rod(g, [x, y - 0.1, z], [x, y + 1.4, z], 0.09, postM);
    if (prev) [0.55, 1.05].forEach(h => rod(g, [prev[0], prev[1] + h, prev[2]], [x, y + h, z], 0.045, postM));
    prev = [x, y, z];
  }
  [CAMP.tent, CAMP.sign].forEach(t => {
    const n = Math.floor(Math.hypot(t[0], t[1]) / 1.15);
    for (let i = 2; i < n - 1; i++) { const f = i / n, x = t[0] * f + rnd(-0.12, 0.12), z = t[1] * f + rnd(-0.12, 0.12); const st = mesh(g, CYL, rockM(0xa09a8c), x, campH(x, z) + 0.03, z, rnd(0.34, 0.46), 0.08, rnd(0.3, 0.42)); st.rotation.y = rnd(0, 3); st.castShadow = false; }
  });
  [[-5.4, 0.6, 0xff5a4a], [5.4, -0.4, 0x4aa8ff], [-1.8, 4.7, 0x5fd04a], [2.4, -4.7, 0xffd23f]].forEach(([x, z, col]) => {
    const y = campH(x, z); mesh(g, CYL, M(0x9a7a4a, { k: 'basket', map: woodTex }), x, y + 0.22, z, 0.5, 0.44, 0.5);
    for (let i = 0; i < 7; i++) ell(g, M(col, { k: 'ing' + col, roughness: 0.4 }), x + rnd(-0.28, 0.28), y + 0.5 + rnd(0, 0.15), z + rnd(-0.28, 0.28), 0.16);
  });
  const okC = () => {
    const x = rnd(-24, 24), z = rnd(-17, 17);
    if (Math.sqrt((x / 15) ** 2 + (z / 11) ** 2) > 1.35) return null;
    if (Math.hypot(x, z) < 3.4 || Math.hypot(x - CAMP.pond[0], z - CAMP.pond[1]) < 2.8 || segDist(x, z, 0, 0, CAMP.tent[0], CAMP.tent[1]) < 0.9 || segDist(x, z, 0, 0, CAMP.sign[0], CAMP.sign[1]) < 0.9) return null;
    return [x, z];
  };
  g.add(grassPatch(save.q === 'low' ? 3000 : 11000, campH, okC, 0x5aa03a));
  g.add(flowerPatch(save.q === 'low' ? 150 : 500, campH, () => { const p = okC(); return p && Math.sqrt((p[0] / 15) ** 2 + (p[1] / 11) ** 2) < 1.05 ? p : null; }, [0xff6b8a, 0xffe14a, 0xffffff, 0xb28aff, 0xff9a3a]));
  // extra camp props: dock, well, drying rack, hay bales, cart, crates
  const plankM = M(0x9a7448, { k: 'dock', map: woodTex }), stoneM = rockM(0x9a968c), hayM = M(0xd9b95a, { k: 'hay', roughness: 1, map: noiseTex });
  { const d = new THREE.Group(), ang = Math.atan2(CAMP.pond[1] - 3.5, CAMP.pond[0] - 3.2);
    for (let i = 0; i < 5; i++) mesh(d, BOX, plankM, 0.62 * i, 0, 0, 0.5, 0.08, 1.25);
    [0, 4].forEach(i => [-0.6, 0.6].forEach(sd => rod(d, [0.62 * i, -0.8, sd], [0.62 * i, 0.5, sd], 0.06, barkM)));
    d.position.set(3.2, 0.2, 3.5); d.rotation.y = -ang; g.add(d); }
  { const w = new THREE.Group(), wx = 2.5, wz = -8.2;
    mesh(w, CYL, stoneM, 0, 0.45, 0, 0.95, 0.9, 0.95); mesh(w, CYL, M(0x0e1a24, { k: 'wellwater', roughness: 0.05 }), 0, 0.8, 0, 0.72, 0.04, 0.72);
    [-0.85, 0.85].forEach(sd => rod(w, [sd, 0.8, 0], [sd, 2.4, 0], 0.07, barkM)); rod(w, [-0.85, 1.9, 0], [0.85, 1.9, 0], 0.05, barkM);
    mesh(w, CON, M(0x8a4a2a, { k: 'roofw', roughness: 0.9 }), 0, 2.95, 0, 1.6, 1.0, 1.6); mesh(w, CYL, M(0x7a5a38, { k: 'bucket', map: woodTex }), 0.3, 1.5, 0, 0.2, 0.28, 0.2);
    w.position.set(wx, campH(wx, wz), wz); g.add(w); }
  { const y = campH(-4.8, -8); rod(g, [-6, y, -8], [-6, y + 2.2, -8], 0.06, barkM); rod(g, [-3.6, y, -8], [-3.6, y + 2.2, -8], 0.06, barkM); rod(g, [-6.05, y + 2.1, -8], [-3.55, y + 2.1, -8], 0.05, barkM);
    [0x6aa84a, 0xc8703a, 0xd8c04a].forEach((col, ci) => { const hm = M(col, { k: 'herb' + col, roughness: 1 }); for (let i = 0; i < 2; i++) { const x = -5.7 + (ci * 2 + i) * 0.5; rod(g, [x, y + 2.1, -8], [x, y + 1.75, -8], 0.012, barkM); ell(g, hm, x, y + 1.55, -8, 0.1, 0.23, 0.1); } }); }
  [[-11.2, -0.9, 0], [-11.4, 0.9, 0.2], [-11.3, 0, 0.1, 1]].forEach(([x, z, r, top]) => { const b = mesh(g, CYL, hayM, x, campH(x, z) + (top ? 1.35 : 0.5), z, 0.5, 0.95, 0.5); b.rotation.z = Math.PI / 2; b.rotation.y = r; });
  { const c = new THREE.Group(), cx = -5.8, cz = 6.4;
    mesh(c, BOX, plankM, 0, 0.85, 0, 2.4, 0.14, 1.4); mesh(c, BOX, plankM, 0, 1.2, 0.68, 2.4, 0.5, 0.08); mesh(c, BOX, plankM, 0, 1.2, -0.68, 2.4, 0.5, 0.08); mesh(c, BOX, plankM, -1.16, 1.2, 0, 0.08, 0.5, 1.4);
    [-0.85, 0.85].forEach(zz => { const wh = mesh(c, CYL, barkM, -0.2, 0.58, zz, 0.58, 0.1, 0.58); wh.rotation.x = Math.PI / 2; });
    [-0.5, 0.5].forEach(zz => rod(c, [1.2, 0.9, zz], [2.8, 0.58, zz], 0.05, barkM));
    const sack = M(0xcdb38a, { k: 'sack', roughness: 1 }); ell(c, sack, 0.3, 1.3, 0.2, 0.45, 0.36, 0.4); ell(c, sack, -0.45, 1.25, -0.2, 0.4, 0.32, 0.38);
    [0xff5a4a, 0x5fd04a, 0xffd23f].forEach((col, i) => ell(c, M(col, { k: 'ing' + col, roughness: 0.4 }), 0.7 + i * 0.15, 1.15, -0.1 + i * 0.2, 0.16));
    c.position.set(cx, campH(cx, cz), cz); c.rotation.y = 0.5; g.add(c); }
  [[11.2, -1.2, 0.3], [11.6, -2.3, -0.2], [11.3, -1.8, 0.1, 1]].forEach(([x, z, r, top]) => { const b = mesh(g, BOX, M(0x8a5a2a, { k: 'crate', map: woodTex }), x, campH(x, z) + (top ? 1.2 : 0.4), z, 0.8, 0.8, 0.8); b.rotation.y = r; });
  // butterflies
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Group(), col = pick([0xffa0c0, 0xffe070, 0xa0d0ff, 0xffffff]), wm = new THREE.MeshBasicMaterial({ color: C(col), side: THREE.DoubleSide });
    [-1, 1].forEach(s => { const w = pivot(b, 0, 0, 0); const p = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.2), wm); p.position.x = s * 0.14; w.add(p); w.userData.s = s; b.userData['w' + s] = w; });
    b.userData.ph = rnd(0, 6); b.userData.cx = rnd(-8, 8); b.userData.cz = rnd(-5, 5); g.add(b); butterflies.push(b);
  }
}
let campMons = [], cook = null;
const hot = [
  { tab: 'cook', txt: '🍲 Cook',        p: [0, 4.4, 0] },
  { tab: 'team', txt: '⛺ Team',        p: [-8, 4.4, -4] },
  { tab: 'exp',  txt: '🗺️ Expeditions', p: [8.5, 4.4, -3] }
];
const labels = $('#labels');
hot.forEach(h => { const b = document.createElement('button'); b.className = 'lab'; b.textContent = h.txt; b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); openPanel(h.tab); }); h.el = b; labels.appendChild(b); });

function campTarget() {
  for (let i = 0; i < 25; i++) {
    const x = rnd(-10, 10), z = rnd(-6, 6.5);
    if (CAMP_BLOCK.some(b => Math.hypot(x - b[0], z - b[1]) < b[2])) continue;
    if (Math.hypot(x, z) < 3.8 || Math.hypot(x - CAMP.tent[0], z - CAMP.tent[1]) < 3.8 || Math.hypot(x - CAMP.sign[0], z - CAMP.sign[1]) < 2.4 || Math.hypot(x - CAMP.pond[0], z - CAMP.pond[1]) < 3.4) continue;
    if ((x / 11.5) ** 2 + (z / 7.5) ** 2 > 1) continue;
    return [x, z];
  }
  return [-3, 5];
}
function addCampMon(id, x, z, pop) {
  const m = buildMon(id); m.scale.setScalar(1.1 * (MON[id].size || 1)); campGroup.add(m);
  const [tx, tz] = campTarget();
  campMons.push({ id, mesh: m, x, z, tx, tz, wait: rnd(0, 2), spd: rnd(1.1, 1.7), ph: rnd(0, 6), hop: pop ? 1 : 0 });
}
function rebuildCamp() {
  campMons.forEach(c => campGroup.remove(c.mesh)); campMons = [];
  Object.keys(save.owned).forEach(id => { const [x, z] = campTarget(); addCampMon(id, x, z); });
}
function updateCamp(dt, t) {
  for (const c of campMons) {
    let moving = false;
    if (c.wait > 0) c.wait -= dt;
    else {
      const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz);
      if (d < 0.3) { c.wait = rnd(1.5, 4.5); [c.tx, c.tz] = campTarget(); }
      else { c.x += dx / d * c.spd * dt; c.z += dz / d * c.spd * dt; c.mesh.rotation.y = Math.atan2(dx, dz); moving = true; }
    }
    const pd = Math.hypot(c.x, c.z); if (pd < 3.1) { c.x *= 3.1 / (pd || 1); c.z *= 3.1 / (pd || 1); }
    c.hop = Math.max(0, c.hop - dt * 1.5);
    c.mesh.position.set(c.x, campH(c.x, c.z) + (moving ? Math.abs(Math.sin(t * 9 + c.ph)) * 0.2 : Math.sin(t * 3 + c.ph) * 0.03) + Math.sin(c.hop * Math.PI) * 1.8, c.z);
    animParts(c.mesh.userData.parts, t, c.ph, moving ? Math.sin(t * 11 + c.ph) : 0, 0);
  }
  flames.forEach((f, i) => { const k = 0.7 + Math.abs(Math.sin(t * 9 + f.userData.ph)) * 0.7; f.scale.set(0.28 * (1.3 - k * 0.3), 0.5 + k * 0.7, 0.28); f.position.y = 0.2 + f.scale.y * 0.45; f.rotation.y = t * 2 + i; });
  fireLight.intensity = 1.6 + Math.sin(t * 13) * 0.25 + Math.sin(t * 7.3) * 0.2; lanternLight.intensity = 0.9 + Math.sin(t * 5) * 0.08;
  bubbles.forEach(b => { b.position.y = 0.95 + Math.abs(Math.sin(t * 2 + b.userData.ph)) * 0.03; b.scale.setScalar(0.05 + Math.abs(Math.sin(t * 3 + b.userData.ph)) * 0.04); });
  butterflies.forEach(b => {
    const u = b.userData, p = t * 0.5 + u.ph;
    b.position.set(u.cx + Math.sin(p * 1.3) * 3, campH(u.cx, u.cz) + 1.4 + Math.sin(p * 2.1) * 0.5, u.cz + Math.cos(p) * 3); b.rotation.y = p * 1.3;
    const f = Math.sin(t * 22 + u.ph) * 0.9; u.w1.rotation.z = f; u.w1.rotation.y = 0; u['w-1'].rotation.z = -f;
  });
  if (cook) {
    cook.t += dt; cook.acc += dt;
    potShake.rotation.z = Math.sin(cook.t * 28) * 0.035 * Math.min(1, cook.t); potShake.rotation.x = Math.cos(cook.t * 23) * 0.025 * Math.min(1, cook.t);
    stewMat.color.copy(C(cook.col));
    while (cook.acc > 0.05) {
      cook.acc -= 0.05;
      const m = new THREE.Mesh(SPH_LO, fxMat(Math.random() < 0.5 ? cook.col : 0xffffff, 0.85));
      m.scale.setScalar(rnd(0.08, 0.17)); m.position.set(rnd(-.6, .6), STEW_Y + 0.1, rnd(-.6, .6)); scene.add(m);
      fx.push({ m, v: new THREE.Vector3(rnd(-.6, .6), rnd(2, 5) * (0.5 + cook.t / 2.4), rnd(-.6, .6)), life: rnd(0.6, 1.1), t: 0, grav: 5 });
    }
    if (cook.t > 2.4) finishCook();
  } else stewMat.color.lerp(C(0xc89a5a), dt * 2);
}
function startCook(k) {
  if (cook || save.ingr[k] < 4) return;
  save.ingr[k] -= 4; persist(); renderIngr(); closePanel();
  cook = { t: 0, acc: 0, k, col: hex(INGR[k].col), id: pick(INGR[k].pool) };
  beep(220, 1.2, 'triangle', 0.04, 300);
}
function finishCook() {
  const id = cook.id, pos = new THREE.Vector3(0, 1.2, 0);
  potShake.rotation.set(0, 0, 0);
  burst(pos, cook.col, 30, 8, 1.5); burst(pos, 0xffffff, 12, 8, 1.5); ring(new THREE.Vector3(0, 0, 0), cook.col, 9);
  beep(520, 0.5, 'triangle', 0.06, 500);
  if (save.owned[id]) {
    save.owned[id].lvl++;
    const c = campMons.find(m => m.id === id); if (c) c.hop = 1;
    toast(id, MON[id].name + ' came back for seconds!', 'It loved the meal and grew to Lv ' + save.owned[id].lvl + '.');
  } else {
    save.owned[id] = { lvl: 1, xp: 0 };
    addCampMon(id, 0, 3.4, true);
    toast(id, 'A new friend: ' + MON[id].name + '!', 'Attracted by your cooking, it joined your camp. Add it to your team at the tent.');
  }
  persist(); cook = null; renderIngr();
}

/* ---------- menu panels ---------- */
let tab = 'exp';
const typeBadge = t => '<span class="badge" style="background:' + TYPES[t].col + '">' + t + '</span>';
function renderIngr() {
  $('#ingr').innerHTML = Object.entries(INGR).map(([k, v]) => '<span class="ing" title="' + v.name + '"><i class="dot" style="background:' + v.col + '"></i>' + save.ingr[k] + '</span>').join('');
}
function openPanel(t) { tab = t; renderPanel(); $('#menu').hidden = false; beep(600, 0.05, 'triangle', 0.04); }
function closePanel() { $('#menu').hidden = true; }
$('#mclose').onclick = closePanel;
$('#menu').addEventListener('pointerdown', e => { if (e.target.id === 'menu') closePanel(); });
function renderPanel() {
  renderIngr();
  const p = $('#panel');
  if (tab === 'exp') {
    $('#mtitle').textContent = '🗺️ Expeditions';
    p.innerHTML = save.team.length ? '<small>Explore the big open map, fight the roaming creatures, rest at the glowing shrines to heal, and defeat the boss at the far end. Turn on 🤖 Auto-play to let your team do it for you.</small>' : '<div class="card">Pick at least one creature at the tent first!</div>';
    STAGES.forEach((s, i) => {
      const open = i < save.unlocked;
      p.insertAdjacentHTML('beforeend', '<div class="card ' + (open ? '' : 'lock') + '"><div class="t"><h3>' + s.name + (save.cleared && save.cleared[i] ? ' ✓' : '') + '</h3><small>Recommended Lv ' + s.lvl + ' · boss at the end</small></div>' +
        '<button data-go="' + i + '" ' + (open && save.team.length ? '' : 'disabled') + '>' + (open ? 'Go!' : 'Locked') + '</button></div>');
    });
  } else if (tab === 'team') {
    $('#mtitle').textContent = '⛺ Team (' + save.team.length + '/3)';
    p.innerHTML = '<small>Choose up to 3 creatures for your expedition. The first one is your leader.</small><button class="small" data-best="1">⭐ Auto-pick best team</button><div class="grid"></div>';
    const grid = p.querySelector('.grid');
    Object.keys(save.owned).forEach(id => {
      const o = save.owned[id], d = MON[id], m = statMul(o.lvl), ti = save.team.indexOf(id);
      grid.insertAdjacentHTML('beforeend', '<div class="card ' + (ti >= 0 ? 'sel' : '') + '" data-pick="' + id + '"><img src="' + portraits[id] + '"><div class="t"><h3>' + d.name + typeBadge(d.type) + (ti === 0 ? ' ⭐' : '') + '</h3>' +
        '<small>Lv ' + o.lvl + ' · HP ' + Math.round(d.hp * m) + ' · ATK ' + Math.round(d.atk * m) + '</small><small>' + d.skills.map(k => k.name).join(' · ') + '</small>' +
        '<div class="xp"><i style="width:' + (100 * o.xp / xpNeed(o.lvl)) + '%"></i></div></div></div>');
    });
  } else {
    $('#mtitle').textContent = '🍲 Cook';
    p.innerHTML = '<small>Cook a meal from 4 ingredients. The smell attracts a creature; different ingredients attract different types. A creature you already have levels up instead.</small>';
    Object.entries(INGR).forEach(([k, v]) => {
      const types = [...new Set(v.pool.map(id => MON[id].type))].map(typeBadge).join('');
      p.insertAdjacentHTML('beforeend', '<div class="card"><i class="dot" style="background:' + v.col + ';width:28px;height:28px"></i><div class="t"><h3>' + v.name + '</h3><small>You have ' + save.ingr[k] + ' · attracts ' + types + '</small></div><button data-cook="' + k + '" ' + (save.ingr[k] >= 4 && !cook ? '' : 'disabled') + '>Cook (4)</button></div>');
    });
  }
}
$('#panel').addEventListener('click', e => {
  const go = e.target.closest('[data-go]'), pk = e.target.closest('[data-pick]'), ck = e.target.closest('[data-cook]'), bt = e.target.closest('[data-best]');
  if (bt) { const pw = id => (MON[id].hp + MON[id].atk * 4) * statMul(save.owned[id].lvl); save.team = Object.keys(save.owned).sort((a, b) => pw(b) - pw(a)).slice(0, 3); persist(); renderPanel(); }
  else if (go) { closePanel(); startRun(+go.dataset.go); }
  else if (pk) {
    const id = pk.dataset.pick, i = save.team.indexOf(id);
    if (i >= 0) { if (save.team.length > 1) save.team.splice(i, 1); } else if (save.team.length < 3) save.team.push(id);
    persist(); renderPanel();
  } else if (ck) startCook(ck.dataset.cook);
});

/* ================= EXPEDITION (open map) ================= */
let run = null, mapGroup = null, obstacles = [], groups = [], leader = null, leaderRing = null, curStage = 0;
const keys = {}; let dest = null;
const pathZ = x => (Math.sin(x * 0.12) * 7 + Math.sin(x * 0.31) * 1.5) * clamp((MAPW / 2 - 6 - Math.abs(x)) / 14, 0, 1);
const PONDS = [[-14, -18, 3.4], [8, 16, 4], [-30, 14, 3], [22, -15, 3.4]];
function mapH(x, z) {
  let y = (Math.sin(x * 0.13 + 1) * Math.cos(z * 0.17) + Math.sin(x * 0.27 + z * 0.19) * 0.5 + Math.sin(x * 0.6) * Math.cos(z * 0.5) * 0.12) * 0.6;
  y += (Math.sin(x * 0.05 + 2) * Math.cos(z * 0.06) + Math.sin(x * 0.09 - z * 0.07) * 0.6) * 1.5;           // broad rolling hills
  y *= (Math.min(smooth(4, 10, Math.hypot(x - START_X, z)), smooth(4, 12, Math.hypot(x - BOSS_X, z))) * 0.85 + 0.15) * (0.55 + 0.45 * smooth(0, 5, Math.abs(z - pathZ(x))));
  for (const p of PONDS) { const d = Math.hypot(x - p[0], z - p[1]); if (d < p[2] + 1) y -= Math.pow(smooth(p[2] + 1, 0.2, d), 1.2) * 0.9; }
  const out = Math.max(Math.abs(x) - MAPW / 2, Math.abs(z) - MAPH / 2, 0);
  y += Math.min(7, out * out * 0.012 + out * 0.1);                                                            // the world rim rises into forested hills
  return y;
}

function makeUnit(id, lvl, team, x, z, boss, group) {
  const d = MON[id], m = statMul(lvl), s = (boss ? 1.7 : 1) * (d.size || 1);
  const mesh = buildMon(id); mesh.scale.setScalar(s * VS); mesh.position.set(x, 0, z);
  mesh.rotation.y = team ? Math.PI / 2 : -Math.PI / 2; scene.add(mesh);
  const bar = document.createElement('div'); bar.className = 'hp ' + (team ? 'ally' : 'foe');
  bar.innerHTML = '<i></i><b>' + (boss ? 'BOSS ' : '') + d.name + ' Lv' + lvl + '</b>'; overlay.appendChild(bar);
  const hp = d.hp * m * (boss ? 3.2 : 1);
  const u = {
    id, d, team, lvl, mesh, bar, fill: bar.firstChild, x, z, hp, max: hp, atk: d.atk * m * (boss ? 1.25 : 1),
    spd: d.spd, rng: d.rng * 1.2, rate: 1.1, atkCd: rnd(0, 0.8), alive: true, target: null, retarget: 0,
    lunge: 0, flash: 0, skCds: [rnd(1, 3), rnd(2, 4), rnd(3, 5)], buff: 0, shield: 0, shieldT: 0, stun: 0, boss: !!boss, s, h: 2.7 * s * VS, moving: false, ph: rnd(0, 6), dead: 0,
    group: group || null, face: team ? Math.PI / 2 : -Math.PI / 2, wx: x, wz: z, wwait: rnd(0, 3)
  };
  units.push(u); return u;
}
const living = team => units.filter(u => u.alive && u.team === team);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function nearest(u, list) { let best = null, bd = 1e9; for (const f of list) { const d = dist(u, f); if (d < bd) { bd = d; best = f; } } return best; }

function hit(src, t, dmg, crit) {
  if (!t.alive) return;
  if (t.group) t.group.aggro = true;
  const mm = mult(src.d.type, t.d.type);
  let d = dmg * mm * rnd(0.9, 1.1);
  if (!crit && Math.random() < 0.1) { crit = true; d *= 1.5; }
  d = Math.round(Math.max(1, d));
  if (t.shield > 0) { const ab = Math.min(t.shield, d); t.shield -= ab; d -= ab; if (d <= 0) { floatNum(t, 'Blocked', 'heal'); beep(300, 0.05, 'triangle', 0.03); return; } }
  t.hp -= d; t.flash = 0.15;
  floatNum(t, d + (mm > 1 ? '!' : ''), crit ? 'crit' : '');
  burst(t.mesh.position, hex(TYPES[src.d.type].col), 5, 3);
  beep(crit ? 220 : 160, 0.07, 'square', 0.04, -60);
  if (t.hp <= 0) kill(t);
}
function kill(t) {
  t.alive = false; t.dead = 0; t.bar.remove();
  burst(t.mesh.position, 0xffffff, 18, 5); beep(120, 0.25, 'sawtooth', 0.05, -80);
  if (!t.team && run) {
    run.kills++; run.xp += 3 + run.stage * 2 + (t.boss ? 20 : 0);
    if (t.boss || Math.random() < 0.45) {
      const n = t.boss ? 5 : 1;
      for (let i = 0; i < n; i++) { const k = pick(Object.keys(INGR)); run.loot[k] = (run.loot[k] || 0) + 1; if (i === 0) floatNum(t, '+' + INGR[k].name + (n > 1 ? ' ×' + n : ''), 'heal'); }
    }
    if (t.boss) setTimeout(() => endRun('win'), 900);
  }
}
function attack(u, t) {
  u.lunge = 0.25;
  const dmg = u.atk * (u.buff > 0 ? 1.4 : 1);
  if (u.rng > 3) {
    const col = hex(TYPES[u.d.type].col), m = new THREE.Mesh(SPH_LO, fxMat(col));
    m.scale.setScalar(0.2); m.position.set(u.mesh.position.x, u.mesh.position.y + 1.3, u.mesh.position.z); scene.add(m);
    projectiles.push({ m, u, t, dmg, k: 0 });
    beep(520, 0.06, 'triangle', 0.03, 200);
  } else hit(u, t, dmg);
}
function useSkill(u, i = 0) {
  if (state !== 'run' || !u.alive || u.stun > 0 || u.skCds[i] > 0) return false;
  const sk = u.d.skills[i], allies = living(true);
  const foes = living(false).filter(f => dist(u, f) < 14);
  const tgt = u.target && u.target.alive && dist(u, u.target) < 14 ? u.target : nearest(u, foes);
  const support = sk.kind === 'heal' || sk.kind === 'rally' || sk.kind === 'shield';
  if (!support && !tgt) return false;
  u.skCds[i] = sk.cd; u.lunge = 0.45;
  const col = hex(TYPES[u.d.type].col), atk = u.atk * (u.buff > 0 ? 1.4 : 1);
  if (sk.kind === 'heal') {
    allies.forEach(a => { const h = Math.round(a.max * 0.3); a.hp = Math.min(a.max, a.hp + h); floatNum(a, '+' + h, 'heal'); burst(a.mesh.position, 0x7dff7d, 10); });
    ring(u.mesh.position, 0x7dff7d, 7);
  } else if (sk.kind === 'rally') {
    allies.forEach(a => { a.buff = 8; burst(a.mesh.position, 0xffd23f, 10); });
    ring(u.mesh.position, 0xffd23f, 7);
  } else if (sk.kind === 'shield') {
    allies.forEach(a => { a.shield = Math.round(a.max * 0.3); a.shieldT = 8; floatNum(a, 'Shield', 'heal'); burst(a.mesh.position, 0x8ad0ff, 8); });
    ring(u.mesh.position, 0x8ad0ff, 7);
  } else if (sk.kind === 'big') {
    ring(tgt.mesh.position, col, 3); hit(u, tgt, atk * sk.mult, true);
  } else if (sk.kind === 'stun') {
    ring(tgt.mesh.position, col, 6);
    foes.filter(f => dist(f, tgt) < 5).forEach(f => { hit(u, f, atk * sk.mult, true); if (f.alive) { f.stun = f.boss ? 1.2 : 2.5; floatNum(f, 'STUN', 'crit'); } });
  } else {
    ring(tgt.mesh.position, col, 6);
    foes.filter(f => dist(f, tgt) < 5).forEach(f => hit(u, f, atk * sk.mult, true));
  }
  beep(330, 0.3, 'sawtooth', 0.05, 400);
  return true;
}


/* ----- landmarks: ruins, standing stones, healing shrines ----- */
function landmark(g, x, z, kind, st) {
  const y = mapH(x, z), stoneM = M(0xb4ae9e, { k: 'ruinstone', roughness: 0.95, map: noiseTex });
  const pillar = (px, pz, h, w) => { const yy = mapH(px, pz); const m = mesh(g, BOX, stoneM, px, yy + h / 2 - 0.1, pz, w, h, w); m.rotation.y = rnd(-0.15, 0.15); obstacles.push({ x: px, z: pz, r: w * 0.8 }); return m; };
  if (kind === 'ruin') {
    const rot = rnd(0, 3.14), c = Math.cos(rot), sn = Math.sin(rot), P = (lx, lz) => [x + lx * c - lz * sn, z + lx * sn + lz * c];
    [[-2.8, -1.6, 3.6], [2.8, -1.6, 3.2], [-2.8, 1.6, 1.8], [2.8, 1.6, 2.4], [0, -2.4, 1.2]].forEach(([lx, lz, h]) => { const q = P(lx, lz); pillar(q[0], q[1], h, 0.8); });
    const a = P(-2.8, -1.6), b = P(2.8, -1.6), lin = mesh(g, BOX, stoneM, (a[0] + b[0]) / 2, mapH(x, z) + 3.55, (a[1] + b[1]) / 2, 6.4, 0.55, 0.8); lin.rotation.y = -rot;
    for (let i = 0; i < 7; i++) { const q = P(rnd(-3.5, 3.5), rnd(-2.8, 2.8)); addRock(g, q[0], mapH(q[0], q[1]) - 0.05, q[1], rnd(0.25, 0.5), Math.random() < 0.5); }
  } else if (kind === 'stones') {
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, px = x + Math.cos(a) * 3.6, pz = z + Math.sin(a) * 3.6; const m = new THREE.Mesh(ROCKS[i % 5], rockM(0x8a8a86)); m.position.set(px, mapH(px, pz) + 0.95, pz); m.scale.set(0.8, 1.7 + (i % 3) * 0.35, 0.8); m.rotation.y = i; m.castShadow = m.receiveShadow = true; g.add(m); obstacles.push({ x: px, z: pz, r: 0.9 }); }
    mesh(g, CYL, stoneM, x, y + 0.12, z, 1.3, 0.25, 1.3);
    const fl = ell(g, M(0xffb347, { k: 'brazier', emissive: 0xff8a20, emissiveIntensity: 1.6, roughness: 0.4 }), x, y + 0.7, z, 0.35, 0.5, 0.35); fl.castShadow = false;
  } else {
    [1.7, 1.2, 0.7].forEach((r, i) => mesh(g, CYL, stoneM, x, y + 0.12 + i * 0.24, z, r, 0.25, r));
    const cr = mesh(g, CON, M(0x58e0f0, { k: 'shrinecr', emissive: 0x2a9ac0, emissiveIntensity: 1.3, roughness: 0.12, flatShading: true, transparent: true, opacity: 0.93 }), x, y + 1.9, z, 0.65, 2.0, 0.65); cr.castShadow = false; run.spinners.push(cr);
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4, px = x + Math.cos(a) * 2.3, pz = z + Math.sin(a) * 2.3; const t = mesh(g, CON, M(0x58e0f0, { k: 'shrinecr', emissive: 0x2a9ac0, emissiveIntensity: 1.3, roughness: 0.12, flatShading: true, transparent: true, opacity: 0.93 }), px, mapH(px, pz) + 0.5, pz, 0.28, 1.1, 0.28); t.rotation.z = rnd(-0.25, 0.25); t.castShadow = false; }
    obstacles.push({ x, z, r: 1.7 }); run.shrines.push({ x, z });
  }
}

/* ----- map generation ----- */
function startRun(si) {
  if (!save.team.length) return;
  clearWorld();
  const st = STAGES[si]; curStage = si;
  state = 'run'; run = { stage: si, kills: 0, xp: 0, loot: {}, over: false, manualUntil: 0, autoT: 0 };
  setEnv(st);
  campGroup.visible = false;
  mapGroup = new THREE.Group();
  const terr = makeTerrain(MAPW + 64, MAPH + 64, 0.85, mapH, (x, y, z, ny, c) => {
    c.setHex(st.g[0]).lerp(TMP2.setHex(st.g[1]), wob(x, z)).offsetHSL(0, 0, (hash2(x, z) - 0.5) * 0.05);
    c.lerp(TMP2.setHex(st.g[0]).offsetHSL(0, 0, -0.09), smooth(0.35, 0.85, wob(x * 0.3 + 7, z * 0.3)) * 0.4);       // darker meadow patches
    const pa = Math.abs(z - pathZ(x)); if (pa < 2.6 && Math.abs(x) < MAPW / 2) c.lerp(TMP2.setHex(st.path), smooth(2.6, 1.0, pa) * 0.9);
    for (const p of PONDS) { const d = Math.hypot(x - p[0], z - p[1]); if (d < p[2] + 1.6) c.lerp(TMP2.setHex(0xb9a678), smooth(p[2] + 1.6, p[2] - 0.5, d) * 0.8); }
    const out = Math.max(Math.abs(x) - MAPW / 2, Math.abs(z) - MAPH / 2, 0); if (out > 0) c.lerp(TMP2.setHex(st.g[0]).offsetHSL(0, 0, -0.14), clamp(out / 10, 0, 1) * 0.65);
    if (ny < 0.8 || y < -1.2) c.lerp(TMP2.setHex(0x6e6254), clamp((0.9 - ny) * 3 + (-y - 0.6) * 0.4, 0, 1));
  });
  mapGroup.add(terr); mapGroup.userData.terr = terr;
  PONDS.forEach(p => { mapGroup.add(waterMesh(p[0], -0.25, p[1], p[2] + 0.4)); lilies(mapGroup, p[0], -0.25, p[1], p[2], 7); obstacles.push({ x: p[0], z: p[1], r: p[2] - 0.2 }); });
  // landmarks first, then the wild groups roaming between them
  run.shrines = []; run.spinners = [];
  const lms = [], lkinds = ['ruin', 'stones', 'shrine', 'ruin', 'stones', 'shrine']; let lt = 0;
  while (lms.length < lkinds.length && lt++ < 600) {
    const x = rnd(START_X + 10, BOSS_X - 14), z = rnd(-MAPH / 2 + 6, MAPH / 2 - 6);
    if (Math.abs(z - pathZ(x)) < 6 || lms.some(l => Math.hypot(l[0] - x, l[1] - z) < 15) || PONDS.some(p => Math.hypot(x - p[0], z - p[1]) < p[2] + 5)) continue;
    lms.push([x, z, lkinds[lms.length]]);
  }
  lms.forEach(l => landmark(mapGroup, l[0], l[1], l[2], st));
  groups = []; const spots = []; let gt = 0;
  while (spots.length < 13 && gt++ < 800) {
    const x = rnd(START_X + 12, BOSS_X - 12), z = rnd(-MAPH / 2 + 5, MAPH / 2 - 5);
    if (spots.some(q => Math.hypot(q[0] - x, q[1] - z) < 10) || lms.some(l => Math.hypot(l[0] - x, l[1] - z) < 7) || PONDS.some(p => Math.hypot(x - p[0], z - p[1]) < p[2] + 3)) continue;
    spots.push([x, z, Math.min(3, 1 + Math.floor((x - START_X) / (BOSS_X - START_X) * 3))]);
  }
  spots.sort((a, b) => a[0] - b[0]); spots.push([BOSS_X, 0, 3, true]);
  spots.forEach(([gx, gz, tier, isBoss]) => {
    const g = { aggro: false, hx: gx, hz: gz, members: [] }; groups.push(g);
    const n = isBoss ? 2 : 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) g.members.push(makeUnit(pick(st.pool), st.lvl + tier - 1, false, gx + rnd(-1.5, 1.5), gz + rnd(-1.5, 1.5), false, g));
    if (isBoss) g.members.push(makeUnit(pick(st.pool), st.lvl + 4, false, gx + 2, gz, true, g));
  });
  // decor: trees (colliding), forest wall (instanced), rocks, bushes, grass, flowers, mushrooms
  const avoid = (x, z) => spots.some(q => Math.hypot(x - q[0], z - q[1]) < 4.5) || lms.some(l => Math.hypot(x - l[0], z - l[1]) < 5.5) || Math.hypot(x - START_X, z) < 6 || Math.abs(z - pathZ(x)) < 2.6 || PONDS.some(p => Math.hypot(x - p[0], z - p[1]) < p[2] + 1.5);
  const inMap = () => [rnd(-MAPW / 2 + 1, MAPW / 2 - 1), rnd(-MAPH / 2 + 1, MAPH / 2 - 1)];
  const trees = []; let tries = 0;
  while (trees.length < 210 && tries++ < 3000) {
    const [x, z] = inMap();
    if (avoid(x, z)) continue; if (Math.random() > (Math.abs(z - pathZ(x)) > 9 ? 1 : 0.22)) continue;
    const s = rnd(0.8, 1.5); trees.push([x, mapH(x, z), z, s]); obstacles.push({ x, z, r: 0.7 * s });
  }
  const wallN = [], wallF = []; let wt = 0;
  while ((wallN.length < 170 || wallF.length < 380) && wt++ < 9000) {
    const x = rnd(-MAPW / 2 - 30, MAPW / 2 + 30), z = rnd(-MAPH / 2 - 30, MAPH / 2 + 30), o = Math.max(Math.abs(x) - MAPW / 2, Math.abs(z) - MAPH / 2);
    if (o < -0.5) continue;
    const t = [x, mapH(x, z), z, rnd(1.0, 2.0) * (1 + o / 40)];
    if (o < 9) { if (wallN.length < 170) wallN.push(t); } else if (wallF.length < 380) wallF.push(t);
  }
  mapGroup.add(buildForest(trees.concat(wallN), st.kind, st.leaf));
  mapGroup.add(buildForest(wallF, st.kind, st.leaf, true));
  for (let i = 0; i < 52; i++) { const [x, z] = inMap(); if (avoid(x, z)) continue; const s = rnd(0.5, 1.3); addRock(mapGroup, x, mapH(x, z) - 0.05, z, s, Math.random() < 0.5); obstacles.push({ x, z, r: 0.7 * s }); }
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, x = BOSS_X + Math.cos(a) * 7.5, z = Math.sin(a) * 7.5; if (Math.abs(x) > MAPW / 2 - 1) continue; const r = new THREE.Mesh(ROCKS[i % 5], rockM(0x8a8a86)); r.position.set(x, mapH(x, z) + 1.0, z); r.scale.set(0.9, 2.2, 0.9); r.rotation.y = i; r.castShadow = r.receiveShadow = true; mapGroup.add(r); obstacles.push({ x, z, r: 1.0 }); }
  for (let i = 0; i < 24; i++) { const [x, z] = inMap(); if (!avoid(x, z)) mushroom(mapGroup, x, mapH(x, z), z, rnd(0.8, 1.7)); }
  const okM = () => { const x = rnd(-MAPW / 2 - 6, MAPW / 2 + 6), z = rnd(-MAPH / 2 - 6, MAPH / 2 + 6); if (Math.abs(z - pathZ(x)) < 1.3 || PONDS.some(p => Math.hypot(x - p[0], z - p[1]) < p[2] + 0.2)) return null; return [x, z]; };
  mapGroup.add(grassPatch(save.q === 'low' ? 9000 : 38000, mapH, okM, st.g[0]));
  mapGroup.add(flowerPatch(save.q === 'low' ? 300 : 1500, mapH, okM, st.kind === 'crystal' ? [0xa8f0ff, 0xffffff, 0xd8a8ff] : [0xff6b8a, 0xffe14a, 0xffffff, 0xb28aff, 0xff9a3a]));
  const bushes = scatter(ICO, M(0xffffff, { k: 'bush', roughness: 0.95, flatShading: true }), save.q === 'low' ? 80 : 240, mapH, () => { const p = okM(); return p && !avoid(p[0], p[1]) ? p : null; }, c => c.setHex(st.leaf).offsetHSL(rnd(-0.03, 0.03), 0, rnd(-0.1, 0.05)), v => v.set(rnd(0.5, 1.1), rnd(0.4, 0.8), rnd(0.5, 1.1)), false);
  bushes.receiveShadow = true; mapGroup.add(bushes);
  // banners at the start and at the boss gate
  const banner = (x, z, c) => { rod(mapGroup, [x, mapH(x, z), z], [x, mapH(x, z) + 3.6, z], 0.07, barkM); const cl = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.9, 6, 1), new THREE.MeshStandardMaterial({ color: C(c), roughness: 0.9, side: THREE.DoubleSide })); cl.position.set(x + 0.7, mapH(x, z) + 3.1, z); cl.castShadow = true; cl.userData.wave = true; mapGroup.add(cl); };
  banner(START_X + 3, -3, 0x4cdc5a); banner(START_X + 3, 3, 0x4cdc5a); banner(BOSS_X - 11, -4.5, 0xe03a3a); banner(BOSS_X - 11, 4.5, 0xe03a3a);
  scene.add(mapGroup); buildNav();
  save.team.forEach((id, i) => makeUnit(id, save.owned[id].lvl, true, START_X - (i % 2), (i - (save.team.length - 1) / 2) * 2.6, false, null));
  leader = units.find(u => u.team);
  leaderRing = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.5, 32), new THREE.MeshBasicMaterial({ color: C(0xffd23f), side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false }));
  leaderRing.rotation.x = -Math.PI / 2; scene.add(leaderRing); objective = null;
  dest = null;
  $('#camphud').hidden = true; $('#hud').hidden = false; $('#result').hidden = true; closePanel();
  $('#stageName').textContent = st.name; updateAutoBtn();
  buildSkillBar();
  focus.set(START_X, 0.5, 0); focusT.copy(focus); zoomT = 1.2; labKey = ''; run.paused = false; $('#pause').hidden = true; $('#pauseBtn').textContent = '⏸'; updateSpeedBtn();
}
const SKICON = { aoe: '💥', big: '⚔️', heal: '💚', rally: '📣', shield: '🛡️', stun: '⚡' };
function buildSkillBar() {
  const bar = $('#skills'); bar.innerHTML = '';
  units.filter(u => u.team).forEach((u, i) => {
    const e = document.createElement('div'); e.className = 'sk';
    e.innerHTML = '<div class="top"><img src="' + portraits[u.id] + '"><div class="nm"><b>' + u.d.name + '</b><div class="bar"><i></i></div></div></div><div class="sbs">' +
      u.d.skills.map((s, k) => '<div class="sb" data-k="' + k + '"><kbd>' + (i * 3 + k + 1) + '</kbd><span class="ic">' + (SKICON[s.kind] || '✦') + '</span>' + s.name + '<div class="cd"></div></div>').join('') + '</div>';
    e.style.setProperty('--tc', TYPES[u.d.type].col);
    e.querySelector('.top').onclick = ev => { ev.stopPropagation(); if (u.alive) leader = u; };
    e.querySelectorAll('.sb').forEach(sb => sb.onclick = ev => { ev.stopPropagation(); useSkill(u, +sb.dataset.k); });
    u.card = e; bar.appendChild(e);
  });
}
function clearWorld() {
  units.forEach(u => { scene.remove(u.mesh); u.bar.remove(); });
  units = []; fx.forEach(f => scene.remove(f.m)); fx = [];
  projectiles.forEach(p => scene.remove(p.m)); projectiles = [];
  overlay.innerHTML = '';
  if (mapGroup) { scene.remove(mapGroup); if (mapGroup.userData.terr) mapGroup.userData.terr.userData.geo.dispose(); mapGroup = null; }
  if (leaderRing) { scene.remove(leaderRing); leaderRing = null; }
  obstacles = []; groups = []; leader = null; nav = null;
}

function endRun(kind) {
  if (state !== 'run') return;
  state = 'end'; $('#hud').hidden = true; $('#pause').hidden = true;
  const win = kind === 'win', si = run.stage;
  if (win) { save.cleared = save.cleared || {}; save.cleared[si] = 1; }
  const loot = { ...run.loot }; let xp = run.xp;
  if (win) {
    for (let i = 0; i < 4 + run.stage; i++) { const k = pick(Object.keys(INGR)); loot[k] = (loot[k] || 0) + 1; }
    xp += 25 + 12 * run.stage;
  } else {
    xp = Math.floor(xp / 2);
    if (kind === 'lose') Object.keys(loot).forEach(k => loot[k] = Math.floor(loot[k] / 2));
  }
  let html = '';
  const items = Object.entries(loot).filter(([, v]) => v > 0);
  Object.entries(loot).forEach(([k, v]) => save.ingr[k] += v);
  html += '<div class="box"><b>Ingredients collected</b><br>' + (items.length ? items.map(([k, v]) => '<span class="ing"><i class="dot" style="background:' + INGR[k].col + '"></i>' + INGR[k].name + ' ×' + v + '</span>').join(' ') : 'None') + '</div>';
  let lv = '';
  save.team.forEach(id => {
    const o = save.owned[id]; o.xp += xp;
    while (o.xp >= xpNeed(o.lvl)) { o.xp -= xpNeed(o.lvl); o.lvl++; lv += MON[id].name + ' reached Lv' + o.lvl + '! '; }
  });
  html += '<div class="box">Defeated ' + run.kills + ' creatures · team +' + xp + ' XP<br>' + lv + '</div>';
  if (win && run.stage + 1 === save.unlocked && save.unlocked < STAGES.length) { save.unlocked++; html += '<div class="box">New expedition unlocked: <b>' + STAGES[save.unlocked - 1].name + '</b></div>'; }
  if (kind === 'lose') html += '<div class="box">Your team was knocked out and dropped half the loot.</div>';
  if (kind === 'flee') html += '<div class="box">You retreated safely with your loot.</div>';
  persist(); if (win) beep(660, 0.5, 'triangle', 0.06, 400);
  $('#result').innerHTML = '<h2>' + (win ? 'VICTORY!' : kind === 'lose' ? 'DEFEATED' : 'RETREAT') + '</h2>' + html + '<div class="row"><button id="retry">↻ Run it again</button><button id="back">Back to camp</button></div>';
  $('#result').hidden = false;
  $('#back').onclick = toCamp; $('#retry').onclick = () => startRun(si);
}
function toCamp() {
  clearWorld(); state = 'camp'; run = null; setEnv(CAMP_ENV);
  campGroup.visible = true;
  $('#result').hidden = true; $('#hud').hidden = true; $('#camphud').hidden = false;
  focus.set(0, 0.6, 0); focusT.copy(focus); zoomT = 1.1; labKey = ''; $('#pause').hidden = true;
  rebuildCamp(); renderIngr();
}
$('#flee').onclick = () => endRun('flee');
function updateAutoBtn() { const b = $('#auto'); b.textContent = '🤖 Auto-play: ' + (save.auto ? 'ON' : 'OFF'); b.classList.toggle('on', !!save.auto); }
function toggleAuto() { save.auto = !save.auto; persist(); updateAutoBtn(); beep(save.auto ? 700 : 400, 0.1, 'triangle', 0.05); }
$('#auto').onclick = toggleAuto;
let perfScale = 1, perfAcc = 0, perfN = 0, perfGood = 0, perfShadowOff = false;
const basePR = () => save.q === 'low' ? 1 : Math.min(devicePixelRatio, save.q === 'high' ? 2 : 1.75);
function applyQuality() {
  const low = save.q === 'low';
  renderer.setPixelRatio(basePR() * (save.q === 'auto' ? perfScale : 1));
  sun.castShadow = !low && !(save.q === 'auto' && perfShadowOff);
  $('#qual').textContent = '⚙ Graphics: ' + { auto: 'Auto', high: 'High', low: 'Low' }[save.q]; resize();
}
function perfSample(raw) {                                      // Auto mode: lower resolution (then shadows) when below ~40 fps
  if (save.q !== 'auto' || document.hidden || raw > 0.5) return;
  perfAcc += raw; if (++perfN < 90) return;
  const avg = perfAcc / perfN; perfAcc = 0; perfN = 0;
  if (avg > 0.025) { perfGood = 0; if (perfScale > 0.61) { perfScale = Math.max(0.6, perfScale - 0.15); applyQuality(); } else if (!perfShadowOff) { perfShadowOff = true; applyQuality(); } }
  else if (avg < 0.0145 && perfScale < 1) { if (++perfGood >= 3) { perfGood = 0; perfScale = Math.min(1, perfScale + 0.1); applyQuality(); } } else perfGood = 0;
}
$('#qual').onclick = () => { save.q = { auto: 'high', high: 'low', low: 'auto' }[save.q]; perfScale = 1; perfShadowOff = false; persist(); applyQuality(); };

/* ----- input ----- */
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), v2 = new THREE.Vector2();
function pointerWorld(e) {
  v2.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(v2, camera);
  const p = new THREE.Vector3(); return ray.ray.intersectPlane(plane, p) ? p : null;
}
const setDest = e => { const p = pointerWorld(e); if (p) { dest = { x: clamp(p.x, -MAPW / 2 + 1, MAPW / 2 - 1), z: clamp(p.z, -MAPH / 2 + 1, MAPH / 2 - 1) }; run.manualUntil = performance.now() + 3500; } };
const rotate = d => { viewYawT += d * Math.PI / 2; labKey = ''; };
const zoomBy = f => { zoomT = clamp(zoomT * f, 0.7, 2.4); };
const ptrs = new Map(); let pinch0 = 0, zoom0 = 1, pdown = false;
function inspectCamp(e) {
  v2.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(v2, camera);
  const hits = ray.intersectObjects(campMons.map(c => c.mesh), true); if (!hits.length) return;
  let o = hits[0].object; while (o && !campMons.some(c => c.mesh === o)) o = o.parent;
  const c = campMons.find(m => m.mesh === o); if (!c) return;
  c.hop = 1; const d = MON[c.id], l = save.owned[c.id].lvl, m = statMul(l);
  toast(c.id, d.name + ' · Lv ' + l, d.type + ' type · HP ' + Math.round(d.hp * m) + ' · ATK ' + Math.round(d.atk * m) + '<br>' + d.skills.map(k => k.name).join(' · '));
  beep(500 + rnd(0, 200), 0.1, 'triangle', 0.05);
}
canvas.addEventListener('pointerdown', e => {
  ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptrs.size === 2) { const v = [...ptrs.values()]; pinch0 = Math.hypot(v[0][0] - v[1][0], v[0][1] - v[1][1]); zoom0 = zoomT; pdown = false; return; }
  if (state === 'camp') { inspectCamp(e); return; }
  if (state !== 'run' || run.paused) return;
  pdown = true; setDest(e); if (dest) ring(new THREE.Vector3(dest.x, 0, dest.z), 0xffffff, 1.2);
});
canvas.addEventListener('pointermove', e => {
  if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptrs.size === 2) { const v = [...ptrs.values()], d = Math.hypot(v[0][0] - v[1][0], v[0][1] - v[1][1]); if (pinch0 > 10) zoomT = clamp(zoom0 * d / pinch0, 0.7, 2.4); return; }
  if (state === 'run' && pdown && !run.paused) setDest(e);
});
const pointerUp = e => { ptrs.delete(e.pointerId); pdown = false; };
addEventListener('pointerup', pointerUp); addEventListener('pointercancel', pointerUp);
canvas.addEventListener('wheel', e => { e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.1 : 0.9); }, { passive: false });
$('#rotL').onclick = () => rotate(1); $('#rotR').onclick = () => rotate(-1);
$('#zIn').onclick = () => zoomBy(1.2); $('#zOut').onclick = () => zoomBy(1 / 1.2);
const updateSnd = () => { $('#snd').textContent = save.mute ? '🔇' : '🔊'; };
$('#snd').onclick = () => { save.mute = !save.mute; persist(); updateSnd(); };
function setPause(on) {
  if (state !== 'run' || !run) return;
  run.paused = on; $('#pause').hidden = !on; $('#pauseBtn').textContent = on ? '▶' : '⏸';
}
$('#pauseBtn').onclick = () => setPause(!run.paused); $('#resume').onclick = () => setPause(false);
$('#pFlee').onclick = () => { setPause(false); endRun('flee'); };
const updateSpeedBtn = () => { $('#speed').textContent = '⏩ x' + (save.speed || 1); };
$('#speed').onclick = () => { save.speed = (save.speed || 1) % 3 + 1; persist(); updateSpeedBtn(); };
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  keys[k] = true;
  if (e.repeat) return;
  if (k === 'q') rotate(1); else if (k === 'e') rotate(-1); else if (k === '+' || k === '=') zoomBy(1.15); else if (k === '-') zoomBy(1 / 1.15);
  if (state === 'run') {
    if (k === 'p') toggleAuto(); else if (k === 'escape' || k === ' ') setPause(!run.paused);
    const n = parseInt(e.key) - 1, t = units.filter(u => u.team)[Math.floor(n / 3)]; if (t && n >= 0) useSkill(t, n % 3);
  }
});
addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) setPause(true); });

/* ----- simulation ----- */
function fixPos(u) {
  for (const o of obstacles) {
    const dx = u.x - o.x, dz = u.z - o.z; if (dx > 3.5 || dx < -3.5 || dz > 3.5 || dz < -3.5) continue;
    const d = Math.hypot(dx, dz), m = o.r + 0.55 * u.s;
    if (d < m && d > 0.001) { u.x = o.x + dx / d * m; u.z = o.z + dz / d * m; }
  }
  u.x = clamp(u.x, -MAPW / 2 + 1, MAPW / 2 - 1); u.z = clamp(u.z, -MAPH / 2 + 1, MAPH / 2 - 1);
}
function moveTo(u, tx, tz, speed, dt) {
  let dx = tx - u.x, dz = tz - u.z; const d = Math.hypot(dx, dz);
  if (d < 0.05) return d;
  dx /= d; dz /= d;
  for (const o of obstacles) {                                  // steer around trees, rocks and ponds
    const ox = u.x - o.x, oz = u.z - o.z; if (ox > 5 || ox < -5 || oz > 5 || oz < -5) continue;
    const od = Math.hypot(ox, oz), reach = o.r + 2.2;
    if (od < reach && od > 0.01 && (-ox * dx - oz * dz) / od > -0.2) {
      const ax = ox / od, az = oz / od, w = (reach - od) / 2.2;
      let tx2 = -az, tz2 = ax; if (tx2 * dx + tz2 * dz < 0) { tx2 = -tx2; tz2 = -tz2; }
      dx += (ax * 0.8 + tx2 * 1.6) * w; dz += (az * 0.8 + tz2 * 1.6) * w;
    }
  }
  const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  u.x += dx * speed * dt; u.z += dz * speed * dt; u.face = Math.atan2(dx, dz); u.moving = true; return d;
}

/* ----- navigation grid (A*) so units walk around tree clusters and ponds instead of getting stuck ----- */
let nav = null, navBudget = 0;
function buildNav() {
  const W = MAPW, H = MAPH, n = W * H;
  nav = { W, H, b: new Uint8Array(n), g: new Float32Array(n), f: new Float32Array(n), from: new Int32Array(n), seen: new Uint32Array(n), done: new Uint8Array(n), stamp: 0 };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = i + 0.5 - W / 2, z = j + 0.5 - H / 2; if (Math.abs(x) > W / 2 - 1.2 || Math.abs(z) > H / 2 - 1.2) nav.b[j * W + i] = 2; }
  for (const o of obstacles) {
    const r = o.r + 0.65, i0 = Math.max(0, Math.floor(o.x - r + W / 2)), i1 = Math.min(W - 1, Math.floor(o.x + r + W / 2)), j0 = Math.max(0, Math.floor(o.z - r + H / 2)), j1 = Math.min(H - 1, Math.floor(o.z + r + H / 2));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(i + 0.5 - W / 2 - o.x, j + 0.5 - H / 2 - o.z); if (d < o.r + 0.2) nav.b[j * W + i] = 2; else if (d < r && nav.b[j * W + i] < 1) nav.b[j * W + i] = 1; }   // 2 = solid core, 1 = soft margin (passable at a cost)
  }
}
function lineClear(ax, az, bx, bz) {
  if (!nav) return true;
  const W = nav.W, H = nav.H, d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.6);
  for (let k = 1; k <= n; k++) {
    const t = k / n, i = Math.floor(ax + (bx - ax) * t + W / 2), j = Math.floor(az + (bz - az) * t + H / 2);
    if (i < 0 || j < 0 || i >= W || j >= H || nav.b[j * W + i]) return false;
  }
  return true;
}
const NAV_D = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
function navPath(sx, sz, gx, gz) {
  const N = nav, W = N.W, H = N.H, ci = (x, o) => clamp(Math.floor(x + o), 0, o * 2 - 1);
  const si = ci(sx, W / 2), sj = ci(sz, H / 2); let gi = ci(gx, W / 2), gj = ci(gz, H / 2);
  if (N.b[gj * W + gi]) {                                                       // goal inside an obstacle: use the closest free cell
    let best = -1, bd = 1e9;
    for (let r = 1; r <= 6 && best < 0; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      const i = gi + di, j = gj + dj; if (i < 0 || j < 0 || i >= W || j >= H || N.b[j * W + i] > 0) continue;
      const d = Math.hypot(di, dj); if (d < bd) { bd = d; best = j * W + i; }
    }
    if (best < 0) return null; gi = best % W; gj = (best / W) | 0;
  }
  const start = sj * W + si, goal = gj * W + gi; if (start === goal) return [];
  const stamp = ++N.stamp, heap = [start];
  const hf = (i, j) => { const dx = Math.abs(i - gi), dz = Math.abs(j - gj); return dx + dz + (1.414 - 2) * Math.min(dx, dz); };
  N.seen[start] = stamp; N.g[start] = 0; N.f[start] = hf(si, sj); N.from[start] = -1; N.done[start] = 0;
  const push = id => { heap.push(id); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (N.f[heap[p]] <= N.f[heap[k]]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { let l = 2 * k + 1, r = l + 1, m = k; if (l < heap.length && N.f[heap[l]] < N.f[heap[m]]) m = l; if (r < heap.length && N.f[heap[r]] < N.f[heap[m]]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  let found = false, iter = 0;
  while (heap.length && iter++ < 6000) {
    const cur = pop(); if (N.seen[cur] === stamp && N.done[cur]) continue; N.done[cur] = 1;
    if (cur === goal) { found = true; break; }
    const ci0 = cur % W, cj0 = (cur / W) | 0;
    for (const [di, dj, c] of NAV_D) {
      const i = ci0 + di, j = cj0 + dj; if (i < 0 || j < 0 || i >= W || j >= H) continue;
      const id = j * W + i, near = Math.abs(i - si) <= 2 && Math.abs(j - sj) <= 2;
      if (N.b[id] === 2 && !near) continue;                                       // solid cores block; the start may sit inside a blob, so allow stepping out
      if (di && dj && !near && (N.b[cj0 * W + i] === 2 || N.b[j * W + ci0] === 2)) continue;    // no corner cutting
      const g = N.g[cur] + c * (N.b[id] ? 4 : 1);                                  // soft margins are passable but expensive
      if (N.seen[id] !== stamp) { N.seen[id] = stamp; N.done[id] = 0; N.g[id] = 1e9; }
      if (g < N.g[id]) { N.g[id] = g; N.f[id] = g + hf(i, j); N.from[id] = cur; push(id); }
    }
  }
  if (!found) return null;
  const cells = []; for (let c = goal; c !== -1; c = N.from[c]) cells.push([c % W + 0.5 - W / 2, ((c / W) | 0) + 0.5 - H / 2]); cells.reverse();
  const out = []; let a = [sx, sz], k = 0;                                      // string-pulling: keep only the corners that matter
  while (k < cells.length) {
    let far = k; for (let q = cells.length - 1; q > k; q--) if (lineClear(a[0], a[1], cells[q][0], cells[q][1])) { far = q; break; }
    out.push(cells[far]); a = cells[far]; k = far + 1;
  }
  return out;
}
function navMove(u, tx, tz, speed, dt) {
  const d = Math.hypot(tx - u.x, tz - u.z);
  if (!nav || d < 2.5 || lineClear(u.x, u.z, tx, tz)) { u.path = null; return moveTo(u, tx, tz, speed, dt); }
  u.pathAge = (u.pathAge || 0) + dt;
  if ((!u.path || u.pathAge > 1.2 || Math.hypot(tx - u.pgx, tz - u.pgz) > 3) && navBudget > 0) {
    navBudget--; u.path = navPath(u.x, u.z, tx, tz); u.pathAge = 0; u.pgx = tx; u.pgz = tz;
  }
  if (!u.path || !u.path.length) return moveTo(u, tx, tz, speed, dt);
  while (u.path.length > 1 && Math.hypot(u.path[0][0] - u.x, u.path[0][1] - u.z) < 0.9) u.path.shift();
  moveTo(u, u.path[0][0], u.path[0][1], speed, dt); return d;
}
function fight(u, t, dt) {
  const d = dist(u, t);
  u.face = Math.atan2(t.x - u.x, t.z - u.z);
  if (d > u.rng * 0.9) navMove(u, t.x, t.z, u.spd, dt);
  else if (u.atkCd <= 0) { attack(u, t); u.atkCd = u.rate / (u.buff > 0 ? 1.3 : 1); }
}

function autoSkills(allies, wild) {
  for (const a of allies) {
    if (a.stun > 0) continue;
    const foes = wild.filter(f => f.group.aggro && dist(a, f) < 13), boss = foes.some(f => f.boss);
    a.d.skills.forEach((sk, i) => {
      if (a.skCds[i] > 0 || !foes.length) return;
      const k = sk.kind;
      if (k === 'heal') { if (allies.some(x => x.hp < x.max * 0.65)) useSkill(a, i); }
      else if (k === 'shield') { if (boss || allies.some(x => x.hp < x.max * 0.8)) useSkill(a, i); }
      else if (k === 'rally' || k === 'aoe') { if (foes.length >= 2 || boss) useSkill(a, i); }
      else if (k === 'stun') { if (foes.length >= 2 || boss || foes.some(f => f.hp > f.max * 0.6)) useSkill(a, i); }
      else useSkill(a, i);
    });
  }
}

function updateRun(dt) {
  const allies = living(true), wild = living(false), now = performance.now(); navBudget = 5;
  if (!run.over && !allies.length) { run.over = true; setTimeout(() => endRun('lose'), 1100); }
  if (!leader || !leader.alive) leader = allies[0] || leader;

  let combat = false;
  for (const g of groups) {
    const mem = g.members.filter(m => m.alive); if (!mem.length) continue;
    let min = 1e9; for (const m of mem) for (const a of allies) min = Math.min(min, dist(m, a));
    if (!g.aggro && min < 9.5) g.aggro = true; else if (g.aggro && min > 22) g.aggro = false;
    if (g.aggro) combat = true;
  }
  if (!combat) allies.forEach(a => { a.hp = Math.min(a.max, a.hp + a.max * 0.035 * dt); });   // rest between fights
  if (run.shrines) for (const sh of run.shrines) for (const a of allies) if (Math.hypot(a.x - sh.x, a.z - sh.z) < 4.2 && a.hp < a.max) a.hp = Math.min(a.max, a.hp + a.max * 0.1 * dt);   // shrines heal

  let ix = 0, iz = 0;
  if (keys['w'] || keys['arrowup']) iz -= 1; if (keys['s'] || keys['arrowdown']) iz += 1;
  if (keys['a'] || keys['arrowleft']) ix -= 1; if (keys['d'] || keys['arrowright']) ix += 1;
  if (ix || iz) { dest = null; run.manualUntil = now + 3500; }
  const auto = save.auto && now > run.manualUntil;
  const yc = Math.cos(viewYawT), ys = Math.sin(viewYawT), mvx = ix * yc + iz * ys, mvz = -ix * ys + iz * yc;   // keys follow the screen, not the world axes
  if (auto) { run.autoT -= dt; if (run.autoT <= 0) { run.autoT = 0.4; autoSkills(allies, wild); } }

  const slots = [[-2.2, -1.8], [-2.2, 1.8], [-4.2, 0]]; let slotI = 0;
  for (const u of units) {
    if (!u.alive) continue;
    u.moving = false;
    u.atkCd -= dt; for (let k = 0; k < 3; k++) u.skCds[k] -= dt; u.buff -= dt; u.retarget -= dt; u.lunge -= dt; u.flash -= dt;
    if (u.shieldT > 0) { u.shieldT -= dt; if (u.shieldT <= 0) u.shield = 0; }
    if (u.stun > 0) { u.stun -= dt; continue; }
    if (u.team) {
      if (u === leader && (ix || iz)) { const l = Math.hypot(mvx, mvz) || 1; moveTo(u, u.x + mvx / l, u.z + mvz / l, u.spd * 1.1, dt); continue; }
      if (u === leader && dest) { const d = navMove(u, dest.x, dest.z, u.spd * 1.1, dt); if (d < 0.35) dest = null; continue; }
      const near = wild.filter(w => w.group.aggro && dist(u, w) < 14);
      if (near.length) {
        if (!u.target || !u.target.alive || u.retarget <= 0 || !near.includes(u.target)) { u.target = nearest(u, near); u.retarget = 0.6; }
        fight(u, u.target, dt);
      } else if (u === leader) {
        if (auto) {                                                 // auto-play: hunt the next group, west to east, boss last
          const alive = groups.filter(gr => gr.members.some(m => m.alive)), pool = alive.filter(gr => !gr.members.some(m => m.boss)), gs = pool.length ? pool : alive;
          let tgt = null, bd = 1e9; for (const gr of gs) for (const m of gr.members) if (m.alive) { const d = dist(u, m); if (d < bd) { bd = d; tgt = m; } }
          if (tgt) { if (bd > 7) navMove(u, tgt.x, tgt.z, u.spd * 1.1, dt); else tgt.group.aggro = true; }
        }
      } else {
        const a = leader.face, f = [Math.sin(a), Math.cos(a)], r = [Math.cos(a), -Math.sin(a)], s = slots[slotI++ % slots.length];
        const tx = leader.x + f[0] * s[0] + r[0] * s[1], tz = leader.z + f[1] * s[0] + r[1] * s[1];
        if (Math.hypot(tx - u.x, tz - u.z) > 0.6) navMove(u, tx, tz, u.spd * 1.35, dt);
      }
    } else {
      const g = u.group;
      if (g.aggro) {
        const near = allies.filter(a => dist(u, a) < 18);
        if (near.length) {
          if (!u.target || !u.target.alive || u.retarget <= 0) { u.target = nearest(u, near); u.retarget = 0.8; }
          fight(u, u.target, dt);
        }
      } else {
        u.wwait -= dt;
        if (u.wwait <= 0 && moveTo(u, u.wx, u.wz, u.spd * 0.4, dt) < 0.2) { u.wwait = rnd(1.5, 4); u.wx = g.hx + rnd(-5, 5); u.wz = g.hz + rnd(-5, 5); }
        if (Math.hypot(u.x - g.hx, u.z - g.hz) > 11) { u.wx = g.hx; u.wz = g.hz; u.wwait = 0; }
      }
    }
  }
  for (const a of units) {
    if (!a.alive) continue;
    for (const b of units) {
      if (a === b || !b.alive) continue;
      const dx = a.x - b.x, dz = a.z - b.z; if (dx > 2.6 || dx < -2.6 || dz > 2.6 || dz < -2.6) continue;
      const d = Math.hypot(dx, dz) || 0.01, min = 1.5 * (a.s + b.s) / 2;
      if (d < min) { const p = (min - d) * 0.5 * Math.min(1, dt * 8); a.x += dx / d * p; a.z += dz / d * p; }
    }
    fixPos(a);
  }
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i]; p.k += dt * 4;
    const from = p.u.mesh.position, to = p.t.mesh.position, k = Math.min(p.k, 1);
    p.m.position.set(from.x + (to.x - from.x) * k, from.y + 1.3 + Math.sin(k * Math.PI) * 0.8, from.z + (to.z - from.z) * k);
    if (p.k >= 1) { scene.remove(p.m); if (p.t.alive) hit(p.u, p.t, p.dmg); projectiles.splice(i, 1); }
  }
}

let hudT = 0, lastWave = '', objective = null, arrowOn = false, arrowKey = '';
const arrowEl = $('#arrow');
function updateHud(dt) {
  if (!run || !leader || !leaderRing) return;
  leaderRing.position.set(leader.x, mapH(leader.x, leader.z) + 0.1, leader.z); leaderRing.visible = leader.alive;
  hudT -= dt; if (hudT > 0) return; hudT = 0.1;
  units.forEach(u => {
    if (!u.team || !u.card) return;
    u.card.querySelector('.bar i').style.width = Math.max(0, 100 * u.hp / u.max) + '%';
    u.card.querySelectorAll('.sb').forEach((sb, k) => {
      sb.querySelector('.cd').style.height = (u.alive ? Math.max(0, u.skCds[k]) / u.d.skills[k].cd * 100 : 100) + '%';
      sb.classList.toggle('ready', u.alive && u.skCds[k] <= 0 && u.stun <= 0);
    });
    u.card.classList.toggle('dead', !u.alive); u.card.classList.toggle('lead', u === leader);
  });
  const wild = living(false), auto = save.auto && performance.now() > run.manualUntil;
  const bossAlive = wild.some(w => w.boss), rest = wild.filter(w => !w.boss);
  objective = rest.length ? nearest(leader, rest.filter(w => !w.group.aggro).length ? rest.filter(w => !w.group.aggro) : rest) : (wild[0] || null);
  const txt = '🐾 ' + rest.length + ' wild' + (bossAlive ? ' · 👑 boss' : '') + (auto ? ' · 🤖 AUTO' : '');
  if (txt !== lastWave) { lastWave = txt; $('#waveName').textContent = txt; }
  drawMini(wild);
  if (objective && leader) { const t = Math.round(dist(leader, objective)) + ' m'; if (t !== arrowKey) { arrowKey = t; arrowEl.lastChild.textContent = t; } arrowEl.classList.toggle('boss', !!objective.boss); }
}
function placeArrow() {
  let show = false, ax = 0, ay = 0, ang = 0;
  if (objective && objective.alive && leader && state === 'run') {
    const sc = worldToScreen(objective.x, (objective.gh || 0) + 1, objective.z), W = innerWidth, H = innerHeight, mx = 44, top = 70, bot = H - 150;
    if (sc[0] < mx || sc[0] > W - mx || sc[1] < top || sc[1] > bot) {
      const cx = W / 2, cy = (top + bot) / 2, dx = sc[0] - cx, dy = sc[1] - cy, k = Math.min((W / 2 - mx) / (Math.abs(dx) || 1e-6), ((bot - top) / 2) / (Math.abs(dy) || 1e-6));
      ax = cx + dx * k; ay = cy + dy * k; ang = Math.atan2(dy, dx); show = true;
    }
  }
  if (show !== arrowOn) { arrowOn = show; arrowEl.style.display = show ? 'block' : 'none'; }
  if (show) { arrowEl.style.transform = 'translate3d(' + ax.toFixed(1) + 'px,' + ay.toFixed(1) + 'px,0)'; arrowEl.firstChild.style.transform = 'rotate(' + ang.toFixed(3) + 'rad)'; }
}
const mini = $('#mini'), mctx = mini.getContext('2d');
function drawMini(wild) {
  const W = mini.width, k = W / 72, cx = W / 2, cy = W / 2, c = Math.cos(viewYaw), sn = Math.sin(viewYaw), fx = leader ? leader.x : 0, fz = leader ? leader.z : 0;
  const px = (x, z) => cx + ((x - fx) * c - (z - fz) * sn) * k, py = (x, z) => cy + ((x - fx) * sn + (z - fz) * c) * k;
  mctx.clearRect(0, 0, W, W); mctx.save(); mctx.beginPath(); mctx.arc(cx, cy, W / 2 - 2, 0, 6.3); mctx.clip();
  mctx.fillStyle = 'rgba(12,24,20,.75)'; mctx.fillRect(0, 0, W, W);
  mctx.beginPath(); mctx.moveTo(px(-MAPW / 2, -MAPH / 2), py(-MAPW / 2, -MAPH / 2)); [[MAPW / 2, -MAPH / 2], [MAPW / 2, MAPH / 2], [-MAPW / 2, MAPH / 2]].forEach(q => mctx.lineTo(px(q[0], q[1]), py(q[0], q[1]))); mctx.closePath();
  mctx.fillStyle = 'rgba(52,110,62,.85)'; mctx.fill(); mctx.strokeStyle = 'rgba(255,255,255,.6)'; mctx.lineWidth = 1.5; mctx.stroke();
  mctx.beginPath(); for (let x = -MAPW / 2; x <= MAPW / 2; x += 3) { const z = pathZ(x); x === -MAPW / 2 ? mctx.moveTo(px(x, z), py(x, z)) : mctx.lineTo(px(x, z), py(x, z)); }
  mctx.strokeStyle = 'rgba(235,215,160,.6)'; mctx.lineWidth = 3; mctx.stroke();
  mctx.fillStyle = 'rgba(70,140,220,.9)'; PONDS.forEach(p => { mctx.beginPath(); mctx.arc(px(p[0], p[1]), py(p[0], p[1]), p[2] * k, 0, 6.3); mctx.fill(); });
  mctx.fillStyle = '#6ff0ff'; (run.shrines || []).forEach(sh => { const X = px(sh.x, sh.z), Y = py(sh.x, sh.z); mctx.beginPath(); mctx.moveTo(X, Y - 4); mctx.lineTo(X + 3, Y); mctx.lineTo(X, Y + 4); mctx.lineTo(X - 3, Y); mctx.fill(); });
  wild.forEach(w => { if (w.boss) return; mctx.fillStyle = w.group.aggro ? '#ff3b3b' : '#e08a8a'; mctx.beginPath(); mctx.arc(px(w.x, w.z), py(w.x, w.z), 2.4, 0, 6.3); mctx.fill(); });
  units.forEach(u => { if (!u.team || !u.alive) return; mctx.fillStyle = u === leader ? '#ffffff' : '#4cdc5a'; mctx.beginPath(); mctx.arc(px(u.x, u.z), py(u.x, u.z), u === leader ? 4 : 2.8, 0, 6.3); mctx.fill(); });
  const b = wild.find(w => w.boss);
  if (b) { let X = px(b.x, b.z), Y = py(b.x, b.z); const dx = X - cx, dy = Y - cy, d = Math.hypot(dx, dy), lim = W / 2 - 10; if (d > lim) { X = cx + dx / d * lim; Y = cy + dy / d * lim; } mctx.fillStyle = '#ffd23f'; mctx.strokeStyle = '#ff3b3b'; mctx.lineWidth = 2; mctx.beginPath(); mctx.arc(X, Y, 5.5, 0, 6.3); mctx.fill(); mctx.stroke(); }
  mctx.restore(); mctx.beginPath(); mctx.arc(cx, cy, W / 2 - 2, 0, 6.3); mctx.strokeStyle = 'rgba(255,255,255,.55)'; mctx.lineWidth = 2; mctx.stroke();
}

function animParts(P, t, ph, walk, lunge) {
  if (P.legs) P.legs.forEach((l, i) => { l.rotation.x = walk * 0.6 * (i % 2 ? 1 : -1); });
  if (P.tail) P.tail.rotation.y = Math.sin(t * 6 + ph) * 0.4;
  if (P.arms) P.arms.forEach((a, i) => { a.rotation.x = lunge > 0 ? -1.4 : walk * 0.5 * (i ? 1 : -1); });
}
function animateUnits(t, dt) {
  for (const u of units) {
    const m = u.mesh, P = m.userData.parts, sc = u.s * VS;
    const gh = mapH(u.x, u.z);
    if (!u.alive) {
      u.dead += dt; const k = Math.max(0, 1 - u.dead / 0.45);
      m.scale.setScalar(Math.max(0.001, sc * k)); m.position.y -= dt * 2;
      if (k <= 0) { scene.remove(m); u.gone = true; }
      continue;
    }
    m.visible = !leader || dist(u, leader) < 45;
    u.gh = gh; if (!m.visible) continue;
    const walk = u.moving ? Math.sin(t * 12 + u.ph) : 0;
    m.rotation.y += (((u.face - m.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 12);
    m.position.set(u.x, gh + (u.moving ? Math.abs(walk) * 0.15 : Math.sin(t * 3 + u.ph) * 0.03) + (u.d.shape === 'floater' ? 0.25 + Math.sin(t * 2 + u.ph) * 0.15 : 0), u.z);
    const fwd = Math.sin(Math.max(0, u.lunge) / 0.25 * Math.PI) * 0.5;
    m.position.x += Math.sin(u.face) * fwd; m.position.z += Math.cos(u.face) * fwd;
    const sq = u.flash > 0 ? 0.88 : 1;
    m.scale.set(sc * (2 - sq), sc * sq, sc * (2 - sq));
    if (u.shield > 0) {
      if (!u.bub) { u.bub = new THREE.Mesh(SPH, new THREE.MeshStandardMaterial({ color: C(0x8ad0ff), transparent: true, opacity: 0.28, roughness: 0.1, depthWrite: false })); u.bub.position.y = 1.1; u.bub.scale.setScalar(1.6); m.add(u.bub); }
      u.bub.visible = true;
    } else if (u.bub) u.bub.visible = false;
    if (u.stun > 0) m.rotation.z = Math.sin(t * 30) * 0.08; else m.rotation.z = 0;
    animParts(P, t, u.ph, walk, u.lunge);
  }
  units = units.filter(u => !u.gone);
}

/* ---------- main loop ---------- */
const clock = new THREE.Clock();
function resize() { renderer.setSize(innerWidth, innerHeight, false); }
addEventListener('resize', resize);
function placeBars() {                                          // HP bars follow units via transforms (no layout)
  for (const u of units) {
    if (!u.alive) continue;
    let show = false;
    if (u.mesh.visible) {
      const sc = worldToScreen(u.x, (u.gh || 0) + u.h + 0.3, u.z);
      show = sc[0] > -80 && sc[0] < innerWidth + 80 && sc[1] > -40 && sc[1] < innerHeight + 40 && (u.team || u.group.aggro || u.hp < u.max || (leader && dist(u, leader) < 12));
      if (show) {
        u.bar.style.transform = 'translate3d(' + sc[0].toFixed(1) + 'px,' + sc[1].toFixed(1) + 'px,0)';
        const w = Math.round(100 * Math.max(0, u.hp) / u.max); if (w !== u.lastW) { u.lastW = w; u.fill.style.width = w + '%'; }
      }
    }
    if (show !== u.barOn) { u.barOn = show; u.bar.style.display = show ? '' : 'none'; }
  }
}
let labKey = '';
function placeLabels() {                                        // the camp camera is static, so labels only move when the view changes
  const key = [camera.position.x.toFixed(2), camera.position.z.toFixed(2), camera.top.toFixed(2), innerWidth, innerHeight].join('|');
  if (key === labKey) return; labKey = key;
  hot.forEach(h => { const sc = worldToScreen(h.p[0], h.p[1], h.p[2]); h.el.style.left = sc[0].toFixed(1) + 'px'; h.el.style.top = sc[1].toFixed(1) + 'px'; });
}
function loop() {
  requestAnimationFrame(loop);
  const raw = clock.getDelta(), dt = Math.min(raw, 0.05), t = clock.elapsedTime;
  perfSample(raw);
  grassU.uTime.value = t;
  if (state === 'run') {
    if (!run.paused) for (let i = 0, n = save.speed || 1; i < n; i++) updateRun(dt);
    animateUnits(t, run.paused ? 0 : dt);
    if (leader) focusT.set(leader.x, 0.5, leader.z);
    mapGroup.children.forEach(c => { if (c.userData.wave) c.rotation.y = Math.sin(t * 2 + c.position.x) * 0.25; });
  } else if (state === 'end') animateUnits(t, dt);
  else { updateCamp(dt, t); focusT.set(0, 0.6, 0); }
  updateCamera(dt);
  sun.position.set(focus.x + 10, 18, focus.z + 7); sun.target.position.set(focus.x, 0, focus.z); moteC.copy(focus);
  groundPlane.position.x = focus.x; groundPlane.position.z = focus.z;
  if (state === 'run' || state === 'end') { placeBars(); if (state === 'run') { updateHud(run.paused ? 0 : dt); placeArrow(); } else if (arrowOn) placeArrow(); } else placeLabels();
  if (state === 'run' && run.spinners) for (const o of run.spinners) o.rotation.y = t * 0.8;
  for (let i = 0; i < MOTE_N; i++) {
    const v = moteV[i]; motePos[i * 3] += v[0] * dt + Math.sin(t + i) * 0.003; motePos[i * 3 + 1] += v[1] * dt; motePos[i * 3 + 2] += v[2] * dt;
    if (motePos[i * 3 + 1] > 5.5) motePos[i * 3 + 1] = 0.3;
    if (Math.abs(motePos[i * 3] - moteC.x) > 18) motePos[i * 3] = moteC.x + rnd(-16, 16);
    if (Math.abs(motePos[i * 3 + 2] - moteC.z) > 14) motePos[i * 3 + 2] = moteC.z + rnd(-12, 12);
  }
  moteGeo.attributes.position.needsUpdate = true;
  updateFx(dt);
  renderer.render(scene, camera);
}


/* ---------- fullscreen ---------- */
function msgToast(text) {
  const t = $('#toast'); t.innerHTML = '<div class="card"><div class="t"><small>' + text + '</small></div></div>';
  t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => t.hidden = true, 6000);
}
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
function toggleFullscreen() {
  const de = document.documentElement;
  if (fsEl()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
  const req = de.requestFullscreen || de.webkitRequestFullscreen;
  if (!req) { msgToast('This browser has no fullscreen mode (iPhone). Tap Share → "Add to Home Screen" and open the game from your home screen for a true fullscreen view.'); return; }
  const p = req.call(de, { navigationUI: 'hide' });
  const after = () => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} };
  if (p && p.then) p.then(after).catch(() => msgToast('Fullscreen was blocked by the browser.')); else after();
}
function updateFsBtn() { const on = !!fsEl(); $('#fs').textContent = on ? '⛶ Exit fullscreen' : '⛶ Fullscreen'; $('#fs2').textContent = on ? '✕' : '⛶'; resize(); }
$('#fs').onclick = toggleFullscreen; $('#fs2').onclick = toggleFullscreen;
['fullscreenchange', 'webkitfullscreenchange', 'orientationchange'].forEach(ev => document.addEventListener(ev, () => setTimeout(updateFsBtn, 100)));
addEventListener('orientationchange', () => setTimeout(resize, 200));
if (window.matchMedia && matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches) $('#fs').style.display = 'none';

/* ---------- boot ---------- */
setEnv(CAMP_ENV);
buildCampWorld();
makePortraits();
applyQuality(); updateSnd(); updateSpeedBtn();
rebuildCamp(); renderIngr();
$('#loading').classList.add('gone');
loop();
