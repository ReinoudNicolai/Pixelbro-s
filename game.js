'use strict';
/* VOXEL QUEST — original voxel auto-battler. Three.js r128. */
const $ = s => document.querySelector(s);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];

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
  emberfox:  { name: 'Emberfox',  type: 'fire',  shape: 'quad',    c: [0xff7a2e, 0xffd98a], hp: 95,  atk: 15, spd: 2.6, rng: 1.7, ears: 1, tail: 1, skill: { name: 'Flame Burst',  kind: 'aoe',  mult: 1.8, cd: 7 } },
  sproutle:  { name: 'Sproutle',  type: 'leaf',  shape: 'blob',    c: [0x62c84e, 0xb6f08a], hp: 120, atk: 11, spd: 2.0, rng: 1.6, skill: { name: 'Soothing Spores', kind: 'heal', cd: 9 } },
  aquibble:  { name: 'Aquibble',  type: 'water', shape: 'blob',    c: [0x3d9bff, 0xaee0ff], hp: 105, atk: 14, spd: 2.2, rng: 4.5, skill: { name: 'Aqua Jet',     kind: 'big',  mult: 3.2, cd: 6 } },
  zapbit:    { name: 'Zapbit',    type: 'volt',  shape: 'quad',    c: [0xffd21f, 0x8a5a14], hp: 80,  atk: 17, spd: 3.0, rng: 4.5, ears: 1, tail: 1, skill: { name: 'Chain Bolt',   kind: 'aoe',  mult: 1.5, cd: 6 } },
  stonk:     { name: 'Stonk',     type: 'rock',  shape: 'biped',   c: [0xa08a6a, 0x6e5c43], hp: 170, atk: 13, spd: 1.6, rng: 1.8, size: 1.15, skill: { name: 'War Cry',      kind: 'rally', cd: 10 } },
  gloomy:    { name: 'Gloomy',    type: 'ghost', shape: 'floater', c: [0x8a5cd6, 0xd8b8ff], hp: 85,  atk: 16, spd: 2.3, rng: 4.8, skill: { name: 'Shadow Ball',  kind: 'big',  mult: 3.0, cd: 6 } },
  thornback: { name: 'Thornback', type: 'leaf',  shape: 'quad',    c: [0x3e9a3a, 0xf2e27a], hp: 130, atk: 14, spd: 2.0, rng: 1.7, tail: 1, skill: { name: 'Thorn Storm',  kind: 'aoe',  mult: 1.7, cd: 7 } }
};
const ALL = Object.keys(MON);

const INGR = {
  red:    { col: '#ff5a4a', name: 'Red Mushroom', pool: ['emberfox', 'stonk'] },
  blue:   { col: '#4aa8ff', name: 'Blue Berry',   pool: ['aquibble', 'gloomy'] },
  green:  { col: '#5fd04a', name: 'Green Herb',   pool: ['sproutle', 'thornback'] },
  yellow: { col: '#ffd23f', name: 'Golden Nut',   pool: ['zapbit', 'zapbit', 'emberfox', 'gloomy'] }
};

const STAGES = [
  { name: 'Meadow Hollow',  lvl: 1,  pool: ['sproutle', 'thornback', 'aquibble'], sky: 0x9fd8ff },
  { name: 'Ember Caves',    lvl: 3,  pool: ['emberfox', 'stonk', 'zapbit'],       sky: 0xffc9a0 },
  { name: 'Gloom Marsh',    lvl: 5,  pool: ['gloomy', 'aquibble', 'thornback'],   sky: 0xb7a5d9 },
  { name: 'Thunder Peaks',  lvl: 8,  pool: ['zapbit', 'stonk', 'emberfox'],       sky: 0xc4d3e8 },
  { name: 'Crystal Summit', lvl: 11, pool: ALL,                                    sky: 0xa8f0ee }
];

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
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };
const xpNeed = lvl => 40 * lvl;
const statMul = lvl => 1 + 0.18 * (lvl - 1);

/* ---------- three setup ---------- */
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fd8ff);
scene.fog = new THREE.Fog(0x9fd8ff, 35, 80);
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
camera.position.set(0, 12, 17);

scene.add(new THREE.HemisphereLight(0xffffff, 0x88aa66, 0.75));
const sun = new THREE.DirectionalLight(0xffffff, 0.8);
sun.position.set(8, 16, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 12, bottom: -12, near: 1, far: 50 });
scene.add(sun);

const matCache = {};
const mat = c => matCache[c] || (matCache[c] = new THREE.MeshLambertMaterial({ color: c, flatShading: true }));
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
function box(g, w, h, d, col, x, y, z) {
  const m = new THREE.Mesh(boxGeo, mat(col));
  m.scale.set(w, h, d); m.position.set(x, y, z); m.castShadow = true;
  g.add(m); return m;
}

/* ---------- island ---------- */
function buildIsland() {
  const g = new THREE.Group();
  const cells = [];
  for (let x = -12; x <= 12; x++) for (let z = -8; z <= 8; z++) {
    const r = Math.sqrt((x / 12) ** 2 + (z / 8) ** 2);
    if (r > 1) continue;
    const checker = (x + z) & 1;
    cells.push([x, -0.5, z, checker ? 0x6fcf55 : 0x65c24e]);
    if (r < 0.9) cells.push([x, -1.5, z, 0x8a6a45]);
    if (r < 0.7) cells.push([x, -2.5, z, 0x75593a]);
    if (r < 0.45) cells.push([x, -3.5, z, 0x654c31]);
  }
  const im = new THREE.InstancedMesh(boxGeo, new THREE.MeshLambertMaterial({ flatShading: true }), cells.length);
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  cells.forEach((c, i) => {
    m4.makeTranslation(c[0], c[1], c[2]); im.setMatrixAt(i, m4);
    col.setHex(c[3]).offsetHSL(0, 0, rnd(-0.03, 0.03)); im.setColorAt(i, col);
  });
  im.receiveShadow = true; im.castShadow = true;
  g.add(im);
  // trees / rocks on the rim
  for (let i = 0; i < 26; i++) {
    const a = rnd(0, Math.PI * 2), r = rnd(0.86, 0.98);
    const x = Math.round(Math.cos(a) * 12 * r), z = Math.round(Math.sin(a) * 8 * r);
    if (Math.abs(z) < 4.5 && Math.abs(x) < 10) continue;
    if (Math.random() < 0.75) {
      const t = new THREE.Group();
      box(t, 0.5, 1.4, 0.5, 0x7a5230, 0, 0.7, 0);
      const s = rnd(1.2, 1.8);
      box(t, s, 1, s, 0x3f9a3a, 0, 1.8, 0); box(t, s * 0.65, 0.8, s * 0.65, 0x4fb048, 0, 2.6, 0);
      t.position.set(x, 0, z); g.add(t);
    } else {
      const s = rnd(0.7, 1.3); box(g, s, s * 0.8, s, 0x9a9a9a, x, s * 0.4, z);
    }
  }
  scene.add(g);
  return g;
}
buildIsland();

const clouds = [];
for (let i = 0; i < 9; i++) {
  const c = new THREE.Group();
  for (let j = 0; j < 4; j++) box(c, rnd(2, 4), rnd(0.8, 1.3), rnd(1.5, 2.5), 0xffffff, j * 1.8, rnd(-.2, .2), rnd(-.5, .5)).castShadow = false;
  c.position.set(rnd(-40, 40), rnd(7, 14), rnd(-30, -6));
  c.userData.v = rnd(0.2, 0.6); scene.add(c); clouds.push(c);
}

/* ---------- monster builder ---------- */
function buildMon(id) {
  const d = MON[id], [A, B] = d.c, g = new THREE.Group(), parts = {};
  const eye = (x, y, z, s = 0.13) => { box(g, s, s * 1.3, 0.06, 0x111111, x, y, z); };
  if (d.shape === 'quad') {
    parts.body = box(g, 0.9, 0.7, 1.3, A, 0, 0.78, 0);
    parts.head = box(g, 0.8, 0.7, 0.75, A, 0, 1.3, 0.8);
    box(g, 0.42, 0.3, 0.3, B, 0, 1.2, 1.25);
    eye(-0.22, 1.42, 1.19); eye(0.22, 1.42, 1.19);
    if (d.ears) { box(g, 0.2, 0.5, 0.2, A, -0.26, 1.85, 0.7); box(g, 0.2, 0.5, 0.2, A, 0.26, 1.85, 0.7); box(g, 0.1, 0.2, 0.1, B, -0.26, 2.1, 0.7); box(g, 0.1, 0.2, 0.1, B, 0.26, 2.1, 0.7); }
    if (d.tail) parts.tail = box(g, 0.28, 0.28, 0.8, B, 0, 1.05, -1.0);
    if (id === 'thornback') for (let i = 0; i < 3; i++) box(g, 0.25, 0.35, 0.25, B, 0, 1.25, -0.4 + i * 0.4);
    parts.legs = [[-.3, .5], [.3, .5], [-.3, -.5], [.3, -.5]].map(p => box(g, 0.22, 0.45, 0.22, B, p[0], 0.22, p[1]));
  } else if (d.shape === 'blob') {
    parts.body = box(g, 1.3, 1.1, 1.3, A, 0, 0.7, 0);
    box(g, 0.9, 0.55, 0.1, B, 0, 0.5, 0.66);
    eye(-0.3, 0.98, 0.66, 0.16); eye(0.3, 0.98, 0.66, 0.16);
    box(g, 0.3, 0.45, 0.3, B, 0, 1.45, 0);
    if (id === 'sproutle') { box(g, 0.7, 0.15, 0.3, 0x4ab04a, -.4, 1.8, 0); box(g, 0.7, 0.15, 0.3, 0x4ab04a, .4, 1.8, 0); }
    if (id === 'aquibble') { box(g, 0.25, 0.7, 0.4, B, 0, 1.4, -0.4); }
    parts.legs = [-.35, .35].map(x => box(g, 0.35, 0.2, 0.4, B, x, 0.1, 0.2));
  } else if (d.shape === 'biped') {
    parts.legs = [-.3, .3].map(x => box(g, 0.4, 0.7, 0.4, B, x, 0.35, 0));
    parts.body = box(g, 1.2, 1.1, 0.8, A, 0, 1.25, 0);
    box(g, 0.7, 0.5, 0.1, B, 0, 1.3, 0.42);
    parts.head = box(g, 0.75, 0.65, 0.7, A, 0, 2.05, 0.05);
    eye(-0.2, 2.1, 0.41); eye(0.2, 2.1, 0.41);
    parts.arms = [-.82, .82].map(x => box(g, 0.38, 0.95, 0.38, A, x, 1.3, 0));
    box(g, 0.2, 0.3, 0.2, B, -0.25, 2.5, 0); box(g, 0.2, 0.3, 0.2, B, 0.25, 2.5, 0);
  } else { // floater
    parts.body = box(g, 1.1, 1.1, 1.0, A, 0, 1.4, 0);
    box(g, 0.2, 0.4, 0.2, A, -0.35, 2.15, 0); box(g, 0.2, 0.4, 0.2, A, 0.35, 2.15, 0);
    box(g, 0.28, 0.34, 0.06, 0xffffff, -0.28, 1.55, 0.51); box(g, 0.28, 0.34, 0.06, 0xffffff, 0.28, 1.55, 0.51);
    box(g, 0.12, 0.16, 0.08, 0x111111, -0.28, 1.55, 0.53); box(g, 0.12, 0.16, 0.08, 0x111111, 0.28, 1.55, 0.53);
    box(g, 0.5, 0.12, 0.06, B, 0, 1.15, 0.51);
    parts.legs = [-.3, 0, .3].map(x => box(g, 0.25, 0.4, 0.25, A, x, 0.7, 0));
    parts.arms = [-.75, .75].map(x => box(g, 0.3, 0.3, 0.3, B, x, 1.4, 0.1));
  }
  g.userData.parts = parts;
  return g;
}

/* ---------- portraits ---------- */
const portraits = {};
function makePortraits() {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(128, 128);
  const s = new THREE.Scene();
  s.add(new THREE.HemisphereLight(0xffffff, 0x888888, 1.0));
  const dl = new THREE.DirectionalLight(0xffffff, 0.6); dl.position.set(3, 5, 4); s.add(dl);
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
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.value = f; if (slide) o.frequency.linearRampToValueAtTime(f + slide, actx.currentTime + t);
    g.gain.value = v; g.gain.linearRampToValueAtTime(0, actx.currentTime + t);
    o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + t);
  } catch (e) {}
}

/* ---------- battle state ---------- */
const overlay = $('#overlay');
let state = 'menu', units = [], fx = [], projectiles = [], campMons = [];
let battle = null;

function makeUnit(id, lvl, team, x, z, boss) {
  const d = MON[id], m = statMul(lvl), s = (boss ? 1.7 : 1) * (d.size || 1);
  const mesh = buildMon(id); mesh.scale.setScalar(s); mesh.position.set(x, 0, z);
  mesh.rotation.y = team ? Math.PI / 2 : -Math.PI / 2; scene.add(mesh);
  const bar = document.createElement('div'); bar.className = 'hp ' + (team ? 'ally' : 'foe');
  bar.innerHTML = '<i></i><b>' + (boss ? 'BOSS ' : '') + 'Lv' + lvl + '</b>'; overlay.appendChild(bar);
  const hp = d.hp * m * (boss ? 3.2 : 1);
  const u = {
    id, d, team, lvl, mesh, bar, fill: bar.firstChild, x, z, hp, max: hp, atk: d.atk * m * (boss ? 1.25 : 1),
    spd: d.spd, rng: d.rng, rate: 1.1, atkCd: rnd(0, 0.8), alive: true, target: null, retarget: 0,
    lunge: 0, flash: 0, skCd: rnd(1, 3), buff: 0, boss: !!boss, s, h: 2.7 * s, moving: false, ph: rnd(0, 6), dead: 0
  };
  units.push(u); return u;
}
const living = team => units.filter(u => u.alive && u.team === team);
function clampArena(u) {
  const k = (u.x / 11) ** 2 + (u.z / 7) ** 2;
  if (k > 1) { const s = 1 / Math.sqrt(k); u.x *= s; u.z *= s; }
}

function worldToScreen(x, y, z) {
  const v = new THREE.Vector3(x, y, z).project(camera);
  return [(v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight];
}
function floatNum(u, text, cls) {
  const [sx, sy] = worldToScreen(u.mesh.position.x + rnd(-.3, .3), u.h + 0.5, u.mesh.position.z);
  const e = document.createElement('div'); e.className = 'dmg ' + (cls || '') + (u.team ? '' : ' foe');
  e.textContent = text; e.style.left = sx + 'px'; e.style.top = sy + 'px'; overlay.appendChild(e);
  setTimeout(() => e.remove(), 900);
}
function burst(pos, color, n = 14, up = 4) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(boxGeo, new THREE.MeshBasicMaterial({ color }));
    m.scale.setScalar(rnd(0.12, 0.28)); m.position.copy(pos); m.position.y += 1;
    scene.add(m);
    fx.push({ m, v: new THREE.Vector3(rnd(-3, 3), rnd(1, up), rnd(-3, 3)), life: rnd(0.4, 0.8), t: 0 });
  }
}
function ring(pos, color, size = 5) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.9, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; m.position.set(pos.x, 0.08, pos.z); scene.add(m);
  fx.push({ m, ring: true, size, life: 0.55, t: 0 });
}

function hit(src, t, dmg, crit) {
  if (!t.alive) return;
  const mm = mult(src.d.type, t.d.type);
  let d = dmg * mm * rnd(0.9, 1.1);
  if (!crit && Math.random() < 0.1) { crit = true; d *= 1.5; }
  d = Math.max(1, Math.round(d));
  t.hp -= d; t.flash = 0.15;
  floatNum(t, d + (mm > 1 ? '!' : ''), crit ? 'crit' : '');
  burst(t.mesh.position, parseInt(TYPES[src.d.type].col.slice(1), 16), 5, 3);
  beep(crit ? 220 : 160, 0.07, 'square', 0.04, -60);
  if (t.hp <= 0) kill(t);
}
function kill(t) {
  t.alive = false; t.dead = 0; t.bar.remove();
  burst(t.mesh.position, 0xffffff, 18, 5); beep(120, 0.25, 'sawtooth', 0.05, -80);
}

function attack(u, t) {
  u.lunge = 0.25;
  const dmg = u.atk * (u.buff > 0 ? 1.4 : 1);
  if (u.rng > 3) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), new THREE.MeshBasicMaterial({ color: parseInt(TYPES[u.d.type].col.slice(1), 16) }));
    m.position.set(u.mesh.position.x, 1.3, u.mesh.position.z); scene.add(m);
    projectiles.push({ m, u, t, dmg, k: 0 });
    beep(520, 0.06, 'triangle', 0.03, 200);
  } else hit(u, t, dmg);
}

function nearest(u, list) {
  let best = null, bd = 1e9;
  for (const f of list) { const d = Math.hypot(f.x - u.x, f.z - u.z); if (d < bd) { bd = d; best = f; } }
  return best;
}

function useSkill(u) {
  if (state !== 'battle' || !u.alive || u.skCd > 0) return;
  const sk = u.d.skill, foes = living(false), allies = living(true), tgt = u.target && u.target.alive ? u.target : nearest(u, foes);
  if (sk.kind !== 'heal' && sk.kind !== 'rally' && !tgt) return;
  u.skCd = sk.cd; u.lunge = 0.45;
  const col = parseInt(TYPES[u.d.type].col.slice(1), 16), atk = u.atk * (u.buff > 0 ? 1.4 : 1);
  if (sk.kind === 'heal') {
    allies.forEach(a => { const h = Math.round(a.max * 0.3); a.hp = Math.min(a.max, a.hp + h); floatNum(a, '+' + h, 'heal'); burst(a.mesh.position, 0x7dff7d, 10); });
    ring(u.mesh.position, 0x7dff7d, 7);
  } else if (sk.kind === 'rally') {
    allies.forEach(a => { a.buff = 8; burst(a.mesh.position, 0xffd23f, 10); });
    ring(u.mesh.position, 0xffd23f, 7);
  } else if (sk.kind === 'big') {
    ring(tgt.mesh.position, col, 3); hit(u, tgt, atk * sk.mult, true);
  } else {
    ring(tgt.mesh.position, col, 6);
    foes.filter(f => Math.hypot(f.x - tgt.x, f.z - tgt.z) < 5).forEach(f => hit(u, f, atk * sk.mult, true));
  }
  beep(330, 0.3, 'sawtooth', 0.05, 400);
}

function spawnWave() {
  const st = STAGES[battle.stage], last = battle.wave === battle.waves - 1;
  const n = last ? 2 : 2 + battle.wave;
  const lvl = st.lvl + battle.wave;
  for (let i = 0; i < n; i++) {
    const z = (i - (n - 1) / 2) * 3.2 + rnd(-.4, .4);
    makeUnit(pick(st.pool), lvl, false, 8.5 + rnd(0, 1.5), z);
  }
  if (last) makeUnit(pick(st.pool), lvl + 2, false, 9.5, 0, true);
  $('#waveName').textContent = last ? 'BOSS WAVE!' : 'Wave ' + (battle.wave + 1) + ' / ' + battle.waves;
}

/* ---------- battle flow ---------- */
function startBattle(stage) {
  if (!save.team.length) return;
  clearWorld();
  state = 'battle'; battle = { stage, wave: 0, waves: 3, timer: 0, over: false };
  scene.background.setHex(STAGES[stage].sky); scene.fog.color.setHex(STAGES[stage].sky);
  save.team.forEach((id, i) => makeUnit(id, save.owned[id].lvl, true, -8, (i - (save.team.length - 1) / 2) * 3.2));
  spawnWave();
  $('#menu').hidden = true; $('#hud').hidden = false; $('#result').hidden = true;
  $('#stageName').textContent = STAGES[stage].name;
  buildSkillBar();
}
function buildSkillBar() {
  const bar = $('#skills'); bar.innerHTML = '';
  units.filter(u => u.team).forEach((u, i) => {
    const e = document.createElement('div'); e.className = 'sk';
    e.innerHTML = '<kbd>' + (i + 1) + '</kbd><img src="' + portraits[u.id] + '"><b>' + u.d.skill.name + '</b><div class="bar"><i></i></div><div class="cd"></div>';
    e.onclick = () => useSkill(u); u.card = e; bar.appendChild(e);
  });
}
function clearWorld() {
  units.forEach(u => { scene.remove(u.mesh); u.bar.remove(); });
  units = []; fx.forEach(f => scene.remove(f.m)); fx = [];
  projectiles.forEach(p => scene.remove(p.m)); projectiles = [];
  overlay.innerHTML = '';
  campMons.forEach(c => scene.remove(c)); campMons = [];
}
function endBattle(win) {
  battle.over = true; state = 'end';
  const st = STAGES[battle.stage]; let html = '';
  if (win) {
    const got = {}; const n = 4 + battle.stage;
    for (let i = 0; i < n; i++) { const k = pick(Object.keys(INGR)); got[k] = (got[k] || 0) + 1; save.ingr[k]++; }
    html += '<div class="box"><b>Ingredients found</b><br>' + Object.entries(got).map(([k, v]) => '<span class="ing"><i class="dot" style="background:' + INGR[k].col + '"></i>' + INGR[k].name + ' ×' + v + '</span>').join(' ') + '</div>';
    const xp = 25 + 12 * battle.stage; let lv = '';
    save.team.forEach(id => {
      const o = save.owned[id]; o.xp += xp;
      while (o.xp >= xpNeed(o.lvl)) { o.xp -= xpNeed(o.lvl); o.lvl++; lv += MON[id].name + ' reached Lv' + o.lvl + '! '; }
    });
    html += '<div class="box">Team +' + xp + ' XP<br>' + lv + '</div>';
    if (battle.stage + 1 === save.unlocked && save.unlocked < STAGES.length) { save.unlocked++; html += '<div class="box">New expedition unlocked: <b>' + STAGES[save.unlocked - 1].name + '</b></div>'; }
    persist(); beep(660, 0.5, 'triangle', 0.06, 400);
  } else html += '<div class="box">Your team was knocked out. Level up or change your team and try again!</div>';
  $('#result').innerHTML = '<h2>' + (win ? 'VICTORY!' : 'DEFEATED') + '</h2>' + html + '<button id="back">Back to camp</button>';
  $('#result').hidden = false; $('#hud').hidden = true;
  $('#back').onclick = toMenu;
}
function toMenu() {
  clearWorld(); state = 'menu'; battle = null;
  scene.background.setHex(0x9fd8ff); scene.fog.color.setHex(0x9fd8ff);
  $('#result').hidden = true; $('#hud').hidden = true; $('#menu').hidden = false;
  buildCamp(); renderMenu();
}
$('#flee').onclick = () => { if (state === 'battle') toMenu(); };
addEventListener('keydown', e => {
  if (state !== 'battle') return;
  const i = parseInt(e.key) - 1, t = units.filter(u => u.team)[i]; if (t) useSkill(t);
});

/* ---------- camp (menu diorama) ---------- */
function buildCamp() {
  campMons.forEach(c => scene.remove(c)); campMons = [];
  save.team.forEach((id, i) => {
    const m = buildMon(id); m.scale.setScalar(1.25 * (MON[id].size || 1));
    m.position.set((i - (save.team.length - 1) / 2) * 3.2 + 3, 0, 1); m.userData.ph = rnd(0, 6);
    scene.add(m); campMons.push(m);
  });
}

/* ---------- menu UI ---------- */
let tab = 'exp';
const typeBadge = t => '<span class="badge" style="background:' + TYPES[t].col + '">' + t + '</span>';
function renderIngr() {
  $('#ingr').innerHTML = Object.entries(INGR).map(([k, v]) => '<span class="ing"><i class="dot" style="background:' + v.col + '"></i>' + save.ingr[k] + '</span>').join('');
}
function renderMenu() {
  renderIngr();
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  const p = $('#panel');
  if (tab === 'exp') {
    p.innerHTML = save.team.length ? '' : '<div class="card">Pick at least one monster in the Team tab first!</div>';
    STAGES.forEach((s, i) => {
      const open = i < save.unlocked;
      p.insertAdjacentHTML('beforeend', '<div class="card ' + (open ? '' : 'lock') + '"><div class="t"><h3>' + s.name + '</h3><small>Recommended Lv ' + s.lvl + ' · 3 waves + boss</small></div>' +
        '<button data-go="' + i + '" ' + (open && save.team.length ? '' : 'disabled') + '>' + (open ? 'Go!' : 'Locked') + '</button></div>');
    });
  } else if (tab === 'team') {
    p.innerHTML = '<small>Choose up to 3 monsters for your expedition team (' + save.team.length + '/3).</small><div class="grid"></div>';
    const grid = p.querySelector('.grid');
    Object.keys(save.owned).forEach(id => {
      const o = save.owned[id], d = MON[id], m = statMul(o.lvl);
      grid.insertAdjacentHTML('beforeend', '<div class="card ' + (save.team.includes(id) ? 'sel' : '') + '" data-pick="' + id + '"><img src="' + portraits[id] + '"><div class="t"><h3>' + d.name + typeBadge(d.type) + '</h3>' +
        '<small>Lv ' + o.lvl + ' · HP ' + Math.round(d.hp * m) + ' · ATK ' + Math.round(d.atk * m) + '</small><small>' + d.skill.name + '</small>' +
        '<div class="xp"><i style="width:' + (100 * o.xp / xpNeed(o.lvl)) + '%"></i></div></div></div>');
    });
  } else {
    p.innerHTML = '<small>Cook a meal with 4 ingredients to attract a new monster. Different ingredients attract different types. Duplicates level up your monster!</small>';
    Object.entries(INGR).forEach(([k, v]) => p.insertAdjacentHTML('beforeend', '<div class="card"><i class="dot" style="background:' + v.col + ';width:28px;height:28px"></i><div class="t"><h3>' + v.name + '</h3><small>You have ' + save.ingr[k] + '</small></div><button data-cook="' + k + '" ' + (save.ingr[k] >= 4 ? '' : 'disabled') + '>Cook (4)</button></div>'));
    p.insertAdjacentHTML('beforeend', '<div id="cookres"></div>');
  }
}
$('#panel').addEventListener('click', e => {
  const go = e.target.closest('[data-go]'), pk = e.target.closest('[data-pick]'), ck = e.target.closest('[data-cook]');
  if (go) startBattle(+go.dataset.go);
  else if (pk) {
    const id = pk.dataset.pick, i = save.team.indexOf(id);
    if (i >= 0) { if (save.team.length > 1) save.team.splice(i, 1); } else if (save.team.length < 3) save.team.push(id);
    persist(); buildCamp(); renderMenu();
  } else if (ck) {
    const k = ck.dataset.cook; if (save.ingr[k] < 4) return;
    save.ingr[k] -= 4; const id = pick(INGR[k].pool); let msg;
    if (save.owned[id]) { save.owned[id].lvl++; msg = MON[id].name + ' came back for seconds and leveled up to Lv' + save.owned[id].lvl + '!'; }
    else { save.owned[id] = { lvl: 1, xp: 0 }; msg = 'A new friend joined: ' + MON[id].name + '!'; }
    persist(); beep(520, 0.4, 'triangle', 0.06, 500); renderMenu();
    $('#cookres').innerHTML = '<div class="card sel"><img src="' + portraits[id] + '"><div class="t"><h3>' + MON[id].name + typeBadge(MON[id].type) + '</h3><small>' + msg + '</small></div></div>';
  }
});
document.querySelectorAll('nav button').forEach(b => b.onclick = () => { tab = b.dataset.tab; renderMenu(); });

/* ---------- update loop ---------- */
function updateBattle(dt) {
  const allies = living(true), foes = living(false);
  for (const u of units) {
    if (!u.alive) continue;
    u.atkCd -= dt; u.skCd -= dt; u.buff -= dt; u.retarget -= dt; u.lunge -= dt; u.flash -= dt;
    const enemies = u.team ? foes : allies;
    if (!enemies.length) { u.moving = false; continue; }
    if (!u.target || !u.target.alive || u.retarget <= 0) { u.target = nearest(u, enemies); u.retarget = 1; }
    const t = u.target, dx = t.x - u.x, dz = t.z - u.z, d = Math.hypot(dx, dz);
    u.mesh.rotation.y = Math.atan2(dx, dz);
    if (d > u.rng * 0.9) { u.x += dx / d * u.spd * dt; u.z += dz / d * u.spd * dt; u.moving = true; }
    else { u.moving = false; if (u.atkCd <= 0) { attack(u, t); u.atkCd = u.rate / (u.buff > 0 ? 1.3 : 1); } }
  }
  // separation
  for (const a of units) for (const b of units) {
    if (a === b || !a.alive || !b.alive) continue;
    const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz) || 0.01, min = 1.3 * (a.s + b.s) / 2;
    if (d < min) { const p = (min - d) * 0.5 * Math.min(1, dt * 8); a.x += dx / d * p; a.z += dz / d * p; }
  }
  units.forEach(u => u.alive && clampArena(u));
  // projectiles
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i]; p.k += dt * 4;
    const from = p.u.mesh.position, to = p.t.mesh.position;
    p.m.position.set(from.x + (to.x - from.x) * Math.min(p.k, 1), 1.3 + Math.sin(Math.min(p.k, 1) * Math.PI) * 0.8, from.z + (to.z - from.z) * Math.min(p.k, 1));
    if (p.k >= 1) { scene.remove(p.m); if (p.t.alive) hit(p.u, p.t, p.dmg); projectiles.splice(i, 1); }
  }
  // flow
  if (!battle.over) {
    if (!allies.length) { battle.over = true; setTimeout(() => endBattle(false), 1200); }
    else if (!foes.length) {
      battle.timer += dt;
      if (battle.timer > 1.2) {
        battle.timer = 0;
        if (battle.wave >= battle.waves - 1) { battle.over = true; endBattle(true); }
        else { battle.wave++; spawnWave(); allies.forEach(a => { a.target = null; }); }
      }
    }
  }
  // hud
  units.filter(u => u.team).forEach(u => {
    if (!u.card) return;
    u.card.querySelector('.bar i').style.width = Math.max(0, 100 * u.hp / u.max) + '%';
    u.card.querySelector('.cd').style.height = (u.alive ? Math.max(0, u.skCd) / u.d.skill.cd * 100 : 100) + '%';
    u.card.classList.toggle('ready', u.alive && u.skCd <= 0);
    u.card.classList.toggle('dead', !u.alive);
  });
}

function animateUnits(t, dt) {
  for (const u of units) {
    const m = u.mesh, P = m.userData.parts, sc = u.s;
    if (!u.alive) {
      u.dead += dt; const k = Math.max(0, 1 - u.dead / 0.45);
      m.scale.setScalar(sc * k); m.position.y -= dt * 2;
      if (k <= 0) { scene.remove(m); u.gone = true; }
      continue;
    }
    const walk = u.moving ? Math.sin(t * 12 + u.ph) : 0;
    m.position.x = u.x; m.position.z = u.z;
    m.position.y = (u.moving ? Math.abs(walk) * 0.18 : Math.sin(t * 3 + u.ph) * 0.04) + (u.d.shape === 'floater' ? 0.25 + Math.sin(t * 2 + u.ph) * 0.15 : 0);
    const lunge = Math.max(0, u.lunge) / 0.25;
    const fwd = Math.sin(lunge * Math.PI) * 0.5;
    m.position.x += Math.sin(m.rotation.y) * fwd; m.position.z += Math.cos(m.rotation.y) * fwd;
    const sq = u.flash > 0 ? 0.85 : 1;
    m.scale.set(sc * (2 - sq), sc * sq, sc * (2 - sq));
    if (P.legs) P.legs.forEach((l, i) => { l.rotation.x = walk * 0.6 * (i % 2 ? 1 : -1); });
    if (P.tail) P.tail.rotation.y = Math.sin(t * 6 + u.ph) * 0.4;
    if (P.arms) P.arms.forEach((a, i) => { a.rotation.x = u.lunge > 0 ? -1.4 : walk * 0.5 * (i ? 1 : -1); });
    // hp bar
    const [sx, sy] = worldToScreen(u.x, u.h + 0.3, u.z);
    u.bar.style.left = sx + 'px'; u.bar.style.top = sy + 'px';
    u.fill.style.width = Math.max(0, 100 * u.hp / u.max) + '%';
  }
  units = units.filter(u => !u.gone);
}

function updateFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i]; f.t += dt; const k = f.t / f.life;
    if (f.ring) { f.m.scale.setScalar(1 + k * f.size); f.m.material.opacity = 0.9 * (1 - k); }
    else { f.v.y -= 14 * dt; f.m.position.addScaledVector(f.v, dt); f.m.scale.multiplyScalar(0.97); }
    if (k >= 1) { scene.remove(f.m); f.m.material.dispose(); fx.splice(i, 1); }
  }
}

const clock = new THREE.Clock(); let camAngle = 0;
const camTarget = new THREE.Vector3(), lookAt = new THREE.Vector3(0, 0.5, 0);
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  clouds.forEach(c => { c.position.x += c.userData.v * dt; if (c.position.x > 45) c.position.x = -45; });
  if (state === 'battle') {
    updateBattle(dt); animateUnits(t, dt);
    const wide = camera.aspect < 1.2 ? 1.5 : 1;
    camTarget.set(0, 12 * wide, 15 * wide); lookAt.set(0, 0.5, 0.5);
  } else if (state === 'end') {
    animateUnits(t, dt); camTarget.copy(camera.position);
  } else {
    camAngle += dt * 0.12;
    camTarget.set(Math.sin(camAngle) * 14 + 3, 7, Math.cos(camAngle) * 14); lookAt.set(3, 1.2, 1);
    campMons.forEach((m, i) => { m.position.y = Math.abs(Math.sin(t * 3 + m.userData.ph)) * 0.25; m.rotation.y = Math.sin(t * 0.8 + i) * 0.6 + camAngle * 0.4; });
  }
  if (state !== 'end') camera.position.lerp(camTarget, Math.min(1, dt * 2.5));
  camera.lookAt(lookAt);
  updateFx(dt);
  renderer.render(scene, camera);
}

/* ---------- boot ---------- */
makePortraits();
buildCamp(); renderMenu();
$('#loading').classList.add('gone');
loop();
