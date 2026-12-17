import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BODY, FOLDS } from './logo.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const { lerp, clamp, smoothstep } = THREE.MathUtils;
const C = { aubergine: '#200e28', fold: '#6e4b84', lilac: '#b697cd', pale: '#ecdff5', gold: '#f4b52e', red: '#cf2a1b' };

/* ---------- The story: one pose per scroll step ---------- */
// x/y/s place the door (m* on narrow screens). flow = coins streaming through, coin = the single coin under check.
const base = { x: 2.35, y: -0.05, s: 1.22, mx: 0, my: 1.3, ms: 0.66, yaw: 0.92, tilt: 0.24, spread: 0, open: 0, twist: 0, flow: 0, coin: 0, coinZ: -2.1, msg: 0, rain: 0, bank: 0, lay: 0, phone: 0, zoom: 0, bg: C.lilac, dark: 0 };
const pose = (o) => ({ ...base, ...o });
const layer = { spread: 0.66, lay: 1, yaw: 0.88, tilt: 0.28, s: 0.94, x: 2.95, ms: 0.5, my: 1.65 };
const verdict = { x: 1.5, y: 0.3, s: 1.08, my: 0.95, ms: 0.62, yaw: 0.98, tilt: 0.22 };
const POSES = [
  pose({ flow: 1, yaw: 0.7, x: 2.5 }),
  pose({ msg: 1, bg: C.aubergine, dark: 1, x: 0, y: 0, mx: 0, my: 0, ms: 1, yaw: 0, tilt: 0, open: 1.25, zoom: 1 }),
  pose({ rain: 1, bg: C.aubergine, dark: 1, x: 0, y: 6.4, s: 0.74, my: 5.2, ms: 0.34, yaw: 1.12, tilt: 0.04 }),
  pose({ bank: 1, flow: 1, x: 0, y: -1.15, s: 0.74, my: -0.75, ms: 0.34, yaw: 1.12, tilt: 0.04, bg: '#c9b0db' }),
  pose(layer), pose(layer), pose(layer), pose(layer),
  pose({ ...verdict, flow: 1, bg: '#35b36b' }),
  pose({ ...verdict, coin: 1, open: 0.05, bg: '#f6bd2c' }),
  pose({ ...verdict, coin: 1, coinZ: -1.75, bg: C.red, dark: 1 }),
  pose({ ...verdict, coin: 1, coinZ: -2.2, twist: 1, bg: '#8a1450', dark: 1 }),
  pose({ phone: 1, x: 4.35, y: 0, s: 0.8, mx: 0.88, my: 1.3, ms: 0.4, yaw: 0.95, bg: C.pale }),
  pose({ yaw: Math.PI * 2, tilt: 0, s: 1.28, x: 2.8, ms: 0.7 }),
];
// The door is four slabs deep; a coin meets the back one first.
const slabOf = (question) => 3 - question;
const LAYERS = 4, ANSWERS = 8, BETWEEN = 3, SCAM = 1, PRIVACY = 12;

/* ---------- Scroll position -> story position ---------- */
let anchors = [];
let vh = innerHeight;
function measure() {
  vh = innerHeight;
  anchors = [];
  for (const el of $$('main > section')) {
    const top = el.getBoundingClientRect().top + scrollY;
    const steps = el.classList.contains('pin') ? 4 : 1;
    for (let k = 0; k < steps; k++) anchors.push(top + (k * el.offsetHeight) / steps * (steps > 1 ? (steps / (steps - 1)) * (1 - vh / el.offsetHeight) : 1));
  }
}
function storyAt(y) {
  for (let i = 0; i < anchors.length - 1; i++) if (y < anchors[i + 1]) return i + clamp((y - anchors[i]) / (anchors[i + 1] - anchors[i]), 0, 1);
  return anchors.length - 1;
}
const goTo = (i) => scrollTo({ top: anchors[i] + 1, behavior: calm ? 'auto' : 'smooth' });

/* ---------- Page state that works with or without 3D ---------- */
const words = $$('#words b'), says = $$('.says > div'), picks = $$('.pick button'), questions = $$('.qs li');
picks.forEach((b, i) => b.addEventListener('click', () => goTo(ANSWERS + i)));
questions.forEach((li, i) => li.firstElementChild.addEventListener('click', () => goTo(LAYERS + i)));
$('#again').addEventListener('click', () => goTo(0));

const leaving = [['#top', 0], ['#scam', 1], ['#cost', 2], ['#between', 3], ['#privacy', 12]].map(([id, at]) => [$(`${id} .copy`), at]);
const colors = POSES.map((p) => new THREE.Color(p.bg));
const mixed = new THREE.Color();
let active = -1;
let onStep = () => {};
const doorAt = { x: innerWidth / 2, y: innerHeight / 2 };
function paintPage(p) {
  const i = Math.floor(p), j = Math.min(i + 1, POSES.length - 1), f = smoothstep(p - i, 0.42, 0.58);
  const burst = i >= LAYERS + 3, flood = $('#flood').style;
  document.body.style.backgroundColor = mixed.copy(colors[i]).lerp(colors[j], burst ? 0 : f).getStyle();
  flood.backgroundColor = colors[j].getStyle();
  flood.clipPath = burst ? `circle(${smoothstep(p - i, 0.3, 0.72) * 125}vmax at ${doorAt.x}px ${doorAt.y}px)` : 'circle(0)';
  document.documentElement.style.setProperty('--ink', (f > 0.5 ? POSES[j] : POSES[i]).dark ? '#f7effc' : C.aubergine);
  // Each scene's words step aside before the next scene arrives.
  for (const [el, at] of leaving) el.style.opacity = 1 - smoothstep(p - at, 0.22, 0.45);
  const now = Math.round(p);
  if (now === active) return;
  active = now;
  words.forEach((w, k) => { w.classList.toggle('on', now === ANSWERS + k); w.style.color = ['#1c7d47', '#c98f06', '#8f170c', '#4c0729'][k]; });
  const verdictNow = clamp(now - ANSWERS, 0, 3), questionNow = clamp(now - LAYERS, 0, 3);
  says.forEach((el, k) => el.classList.toggle('on', k === verdictNow));
  picks.forEach((el, k) => { el.classList.toggle('on', k === verdictNow); el.setAttribute('aria-pressed', k === verdictNow); });
  questions.forEach((el, k) => { el.classList.toggle('on', k === questionNow); el.firstElementChild.setAttribute('aria-expanded', k === questionNow); });
  $('#answer').classList.toggle('dark', verdictNow > 1);
  onStep(now);
}
// Each giant word stretches to the page width using the font's width axis.
function fitWords() {
  const room = innerWidth - 2 * words[0].offsetLeft;
  for (const w of words) {
    let size = Math.min(vh * 0.6, innerWidth * 0.62), lo = 25, hi = 151;
    w.style.fontSize = `${size}px`;
    for (let k = 0; k < 8; k++) {
      const mid = (lo + hi) / 2;
      w.style.fontStretch = `${mid}%`;
      if (w.offsetWidth > room) hi = mid; else lo = mid;
    }
    w.style.fontStretch = `${lo}%`;
    if (w.offsetWidth > room) w.style.fontSize = `${size * room / w.offsetWidth}px`;
  }
}

/* ---------- 3D ---------- */
function world() {
  const canvas = $('#stage');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  camera.position.z = 12;

  // Studio softboxes, used only for reflections.
  const studio = new THREE.Scene();
  const panel = (color, power, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m);
  };
  studio.background = new THREE.Color('#8d75a0').multiplyScalar(0.55);
  panel('#ffffff', 9, 5, 5, -5, 7, 4); panel('#ffffff', 4, 2, 9, 8, 1, 3); panel('#ffe2b0', 3, 8, 2, 0, -7, 4); panel('#e3c8ff', 5, 2, 8, -8, 0, -2);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studio, 0.03).texture;
  scene.environmentIntensity = 0.85;

  const sun = new THREE.DirectionalLight('#fff6ea', 2.6);
  sun.position.set(-4, 6.5, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(innerWidth < 820 ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 8, bottom: -8, near: 1, far: 28 });
  sun.shadow.radius = 9; sun.shadow.blurSamples = 8; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  scene.add(sun, new THREE.AmbientLight('#e9d8ff', 0.5));
  const rim = new THREE.DirectionalLight('#d9b8ff', 0); rim.position.set(5, 4, -5); scene.add(rim); // lifts edges off the dark scenes
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 24), new THREE.ShadowMaterial({ color: '#150619', opacity: 0.3 }));
  wall.position.z = -5; wall.receiveShadow = true;
  scene.add(wall);

  const plastic = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.22, ...o });
  const mesh = (geo, mat, parent, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  /* The door: the logo cut along its middle band into two halves, four slabs deep. */
  const toWorld = ([x, y]) => new THREE.Vector2((x - 112.5) / 75, (126 - y) / 75);
  function outline(d) {
    const pts = []; let at;
    for (const [, cmd, nums] of d.matchAll(/([MLQ])([^MLQZ]+)/g)) {
      const n = nums.trim().split(/\s+/).map(Number);
      if (cmd === 'Q') for (let k = 1; k <= 8; k++) { const t = k / 8, u = 1 - t; pts.push([u * u * at[0] + 2 * u * t * n[0] + t * t * n[2], u * u * at[1] + 2 * u * t * n[1] + t * t * n[3]]); }
      else pts.push(n);
      at = pts.at(-1);
    }
    return pts.map(toWorld);
  }
  const NORMAL = new THREE.Vector2(-0.4982, 0.867); // across the band, towards the upper half
  function half(points, side) {
    const out = [], dist = (p) => p.dot(NORMAL) * side;
    points.forEach((p, i) => {
      const q = points[(i + 1) % points.length], a = dist(p), b = dist(q);
      if (a >= 0) out.push(p);
      if (a * b < 0) out.push(p.clone().lerp(q, a / (a - b)));
    });
    return out.filter((p, i) => p.distanceTo(out[(i + 1) % out.length]) > 1e-4);
  }
  const DEPTH = 0.2, BEVEL = 0.028;
  const extrude = (pts, depth, bevel) => toCreasedNormals(new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 3 }).translate(0, 0, -depth / 2), 0.5);
  const mark = outline(BODY);
  const halves = [1, -1].map((side) => extrude(half(mark, side), DEPTH, BEVEL));
  const folds = FOLDS.map((quad) => {
    const p = quad.map(toWorld), inset = p[2].clone().add(p[3]).sub(p[0]).sub(p[1]).normalize().multiplyScalar(BEVEL + 0.004);
    return extrude([p[0].clone().add(inset), p[1].clone().add(inset), p[2].clone().sub(inset), p[3].clone().sub(inset)], 0.012, 0);
  });

  const rig = new THREE.Group(); scene.add(rig);
  const slabTints = [C.aubergine, '#4a2a5c', '#7d5894', '#a883bf'].map((c) => new THREE.Color(c));
  const lit = new THREE.Color('#f1e4fa');
  const slabs = slabTints.map((tint, i) => {
    const g = new THREE.Group(), mat = plastic(tint);
    const sides = halves.map((geo) => { const m = mesh(geo, mat, g); m.userData.slab = i; return m; });
    if (i === 0 || i === 3) {
      const foldMat = plastic(i ? C.lilac : C.fold);
      folds.forEach((geo, k) => mesh(geo, foldMat, sides[k], 0, 0, (i ? -1 : 1) * (DEPTH / 2 + BEVEL + 0.003)).userData.slab = i);
    }
    rig.add(g);
    return { g, mat, sides, tint, lift: 0 };
  });

  /* Coins lie flat in the slot between the halves. */
  const face = (draw, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; };
  const coinArt = (bg, rim, sign) => (g, w) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, w);
    g.strokeStyle = rim; g.lineWidth = w * 0.022; g.beginPath(); g.arc(w / 2, w / 2, w * 0.415, 0, 7); g.stroke();
    g.fillStyle = sign; g.font = `760 ${w * 0.62}px Flex, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const m = g.measureText('₹');
    g.fillText('₹', w / 2, w / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  };
  const coinMap = face(coinArt('#f4b52e', '#d98f12', '#8a4a06'), 512, 512); coinMap.colorSpace = THREE.SRGBColorSpace;
  const coinBump = face(coinArt('#777', '#fff', '#fff'), 512, 512);
  const gold = { metalness: 0.55, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2 };
  const edgeMat = plastic('#e59d1a', gold), faceMat = plastic('#fff', { ...gold, map: coinMap, bumpMap: coinBump, bumpScale: 1.2 });
  const coinGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.1, 72), rimGeo = new THREE.TorusGeometry(0.595, 0.034, 10, 72).rotateX(Math.PI / 2);
  const coinMats = [edgeMat, faceMat, faceMat];
  function coin() {
    const slot = new THREE.Group(), spin = new THREE.Group();
    slot.rotation.z = Math.atan2(-NORMAL.x, NORMAL.y);
    mesh(coinGeo, coinMats, spin); mesh(rimGeo, edgeMat, spin, 0, 0.05); mesh(rimGeo, edgeMat, spin, 0, -0.05);
    spin.traverse((o) => { o.userData.coin = true; });
    slot.add(spin); rig.add(slot);
    return { slot, spin };
  }
  const stream = Array.from({ length: 3 }, coin), dropped = Array.from({ length: 4 }, () => ({ ...coin(), z: 99 })), checked = coin();
  const START = -5.2, END = 6.6;

  /* Scam messages: the story on the front, the truth on the back. */
  const bubble = (text, ink, size = 64, sender = '') => face((g, w) => {
    g.fillStyle = '#6e4b84'; g.font = '600 38px Flex, sans-serif'; g.textBaseline = 'middle'; g.fillText(sender, 60, 62);
    g.fillStyle = ink; g.font = `560 ${size}px Flex, sans-serif`; g.textBaseline = 'middle';
    const lines = [''];
    for (const word of text.split(' ')) { const next = `${lines.at(-1)} ${word}`.trim(); if (g.measureText(next).width > w - 120) lines.push(word); else lines[lines.length - 1] = next; }
    lines.forEach((l, i) => g.fillText(l, 60, (sender ? 206 : 170) + (i - (lines.length - 1) / 2) * size * 1.18));
  }, 1024, 340);
  const label = (tex, w, h) => { tex.colorSpace = THREE.SRGBColorSpace; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false })); };
  const chats = new THREE.Group(); scene.add(chats);
  const messages = [
    ['Hi Arjun, this is Rahul. This is my new number.', 'A number you have never saved'],
    ['I’m at the hospital with Dad. I need ₹15,000. Urgent!', 'Rushed, and asking for money'],
    ['My UPI isn’t working. Please send it to this ID.', 'The account belongs to Suresh Kumar'],
  ].map(([story, truth], i) => {
    const g = new THREE.Group();
    const front = mesh(new RoundedBoxGeometry(3.5, 1.16, 0.13, 5, 0.065), plastic(i === 1 ? '#d3b9e6' : C.pale), g, 0, 0, 0.066);
    const back = mesh(new RoundedBoxGeometry(3.5, 1.16, 0.13, 5, 0.065), plastic(C.red), g, 0, 0, -0.066);
    const a = label(bubble(story, C.aubergine, 60, i ? `Rahul, 9:${47 + i * 2} pm` : 'Unknown number, 9:47 pm'), 3.5, 1.16), b = label(bubble(truth, '#ffffff', 72), 3.5, 1.16);
    a.position.z = 0.135; b.position.z = -0.135; b.rotation.set(Math.PI, 0, 0);
    g.add(a, b); for (const part of [a, b, front, back]) part.userData.msg = i;
    chats.add(g);
    return { g, turned: false, angle: 0 };
  });

  /* Falling coins that move away from the pointer. */
  const RAIN = innerWidth < 820 ? 24 : 44;
  const rain = new THREE.InstancedMesh(coinGeo, coinMats, RAIN); rain.frustumCulled = false; scene.add(rain);
  const r = (a, b) => a + Math.random() * (b - a);
  const drops = Array.from({ length: RAIN }, () => ({ x: Math.random(), y: r(-4.2, 4.2), z: r(-3, 1), vx: 0, vy: 0, dx: 0, fall: r(0.35, 0.95), rx: r(0, 6), rz: r(0, 6), w: r(-0.9, 0.9), s: r(0.55, 1) }));

  /* Two banks, on the line the coins travel. */
  function bank(color) {
    const g = new THREE.Group(), m = plastic(color);
    mesh(new RoundedBoxGeometry(2.3, 0.2, 1.1, 3, 0.05), m, g, 0, -0.85); mesh(new RoundedBoxGeometry(2, 0.18, 0.95, 3, 0.05), m, g, 0, -0.67);
    for (const x of [-0.72, -0.24, 0.24, 0.72]) mesh(new THREE.CylinderGeometry(0.115, 0.135, 1.1, 24), m, g, x, -0.04, 0.2);
    mesh(new THREE.BoxGeometry(1.6, 1.1, 0.4), plastic(C.fold), g, 0, -0.04, -0.2);
    mesh(new RoundedBoxGeometry(2.1, 0.2, 1, 3, 0.05), m, g, 0, 0.6);
    const roof = new THREE.Shape([[-1.15, 0], [1.15, 0], [0, 0.62]].map(([x, y]) => new THREE.Vector2(x, y)));
    mesh(new THREE.ExtrudeGeometry(roof, { depth: 0.9, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 3 }), m, g, 0, 0.74, -0.45);
    scene.add(g);
    return g;
  }
  const banks = [bank(C.pale), bank('#8a64a1')];

  /* The phone keeps the words; only the score leaves. */
  const phone = new THREE.Group(); scene.add(phone);
  mesh(new RoundedBoxGeometry(1.9, 3.9, 0.24, 6, 0.11), plastic(C.aubergine), phone);
  const screen = label(face((g, w, h) => {
    g.fillStyle = '#3a2148'; g.beginPath(); g.roundRect(0, 0, w, h, 60); g.fill();
    g.fillStyle = C.lilac; g.font = '600 44px Flex, sans-serif'; g.fillText('Messages', 48, 100);
  }, 600, 1260), 1.72, 3.7); screen.position.z = 0.125; phone.add(screen);
  const notes = [['This is Rahul. My new number.', 0.85, C.pale], ['I need ₹15,000. Urgent!', -0.1, '#d3b9e6'], ['Please send it to this ID.', -1.05, C.pale]].map(([text, y, c], i) => {
    const n = mesh(new RoundedBoxGeometry(1.5, 0.74, 0.1, 4, 0.05), plastic(c), phone, 0, y, 0.2);
    const t = label(face((g) => {
      g.fillStyle = C.aubergine; g.font = '600 62px Flex, sans-serif'; g.textBaseline = 'middle';
      const words = text.split(' '), cut = Math.ceil(words.length / 2);
      g.fillText(words.slice(0, cut).join(' '), 44, 105); g.fillText(words.slice(cut).join(' '), 44, 183);
    }, 600, 288), 1.5, 0.72); t.position.z = 0.053; n.add(t);
    return { n, i };
  });
  const score = new THREE.Group(); scene.add(score);
  mesh(new RoundedBoxGeometry(0.98, 0.82, 0.2, 5, 0.09), plastic(C.red), score);
  const num = label(face((g) => { g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '760 190px Flex, sans-serif'; g.fillText('72', 190, 205); g.font = '600 56px Flex, sans-serif'; g.fillText('score', 190, 272); }, 380, 320), 0.98, 0.82); num.position.z = 0.105; score.add(num);
  const READY = 0.6; // the score waits here, in view, until it is sent
  let sent = 0, sending = false;

  /* ---------- Touch, drag and buttons ---------- */
  const pointer = new THREE.Vector2(0, 0), ray = new THREE.Raycaster();
  const drag = { on: false, moved: 0, x: 0, y: 0, yaw: 0, tilt: 0, vy: 0 };
  let touched = false, push = 0, pushing = false, shake = 0, time = 0;
  const pickAt = (e) => {
    pointer.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
    ray.setFromCamera(pointer, camera);
    return ray.intersectObjects([rig, chats, phone, score].filter((o) => o.visible), true).find((h) => { for (let o = h.object; o; o = o.parent) if (!o.visible) return false; return true; })?.object;
  };
  const dropCoin = () => { const c = dropped.find((d) => d.z > END) ?? dropped[0]; c.z = START; };
  const turn = (i) => { messages[i].turned = !messages[i].turned; flipLabel(); };
  const flipLabel = () => { $('#flip').textContent = messages.every((m) => m.turned) ? 'Turn them back' : 'Turn the messages over'; };
  const sendScore = () => { if (sent >= READY) sending = true; };
  const tryDoor = () => { if (!pushing && !calm) { pushing = true; push = 0; } };
  const jolted = (el, by) => el.animate([{ translate: '0 0' }, { translate: `${by}px ${-by / 3}px` }, { translate: `${-by * 0.6}px ${by / 4}px` }, { translate: `${by * 0.3}px 0` }, { translate: '0 0' }], { duration: 360, easing: 'ease-out' });
  $('#drop').addEventListener('click', dropCoin);
  $('#flip').addEventListener('click', () => { const to = !messages.every((m) => m.turned); messages.forEach((m) => { m.turned = to; }); flipLabel(); });
  $('#send').addEventListener('click', sendScore);

  addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('a,button') || !pickAt(e)) return;
    Object.assign(drag, { on: true, moved: 0, x: e.clientX, y: e.clientY });
    document.body.classList.add('held');
    if (e.pointerType === 'mouse') e.preventDefault();
  });
  addEventListener('pointermove', (e) => {
    touched = true;
    pointer.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
    if (!drag.on) { if (e.pointerType === 'mouse') document.documentElement.style.cursor = !e.target.closest('a,button') && pickAt(e) ? 'grab' : ''; return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
    drag.yaw += dx * 0.009; drag.vy = dx * 0.009;
    if (e.pointerType === 'mouse') drag.tilt = clamp(drag.tilt + dy * 0.006, -0.8, 0.8);
  });
  const release = (e) => {
    if (e.pointerType !== 'mouse') touched = false;
    if (!drag.on) return;
    drag.on = false; document.body.classList.remove('held');
    if (e.type !== 'pointerup' || drag.moved > 8) return;
    const hit = pickAt(e)?.userData;
    if (!hit) return;
    if (hit.msg !== undefined && active === SCAM) turn(hit.msg);
    else if (active === PRIVACY) sendScore();
    else if (active >= LAYERS && active < ANSWERS) { if (hit.slab !== undefined) goTo(LAYERS + 3 - hit.slab); }
    else if (active > ANSWERS && active < PRIVACY) tryDoor();
    else dropCoin();
  };
  addEventListener('pointerup', release); addEventListener('pointercancel', release);

  onStep = (now) => {
    pushing = false;
    if (now === ANSWERS + 2 || now === ANSWERS + 3) setTimeout(() => { if (active === now) tryDoor(); }, 320);
    if (now === PRIVACY) { sent = 0.001; sending = false; }
  };

  /* ---------- Frame ---------- */
  let narrow = false, halfW = 5, quality = 1, slow = 0;
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, w < 820 ? 2 : 1.75) * quality);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Keep the composition inside squarish windows by stepping back a little.
    narrow = w <= 820 || w <= h;
    wall.material.opacity = narrow ? 0.13 : 0.3; // shadows fall behind the text on phones
    camera.position.z = narrow ? 12 : 12 * Math.max(1, 1.62 / camera.aspect);
    camera.updateProjectionMatrix();
    halfW = Math.tan(Math.PI / 12) * camera.position.z * camera.aspect;
  }
  const tags = $$('.tag'), at = new THREE.Vector3(), q = {}, dummy = new THREE.Object3D(), white = new THREE.Color();
  let p = 0, intro = calm || scrollY > 100 ? 9 : 0, landed = true;
  const outBack = (t) => 1 + 2.1 * (t - 1) ** 3 + 1.1 * (t - 1) ** 2;
  const ease = (t) => t * t * (3 - 2 * t);
  const tagAt = (el, obj, dy, show) => {
    obj.getWorldPosition(at); at.y += dy; at.project(camera);
    el.style.opacity = show; el.style.transform = `translate(${((at.x + 1) / 2) * innerWidth}px, ${((1 - at.y) / 2) * innerHeight}px) translate(-50%, 0)`;
  };

  function frame(dt, target) {
    // Draw slightly softer when a device cannot keep up.
    slow = clamp(slow + (dt > 0.04 ? 1 : -1), 0, 45);
    if (slow === 45 && quality > 0.7) { quality -= 0.15; slow = 0; resize(); }
    time += calm ? 0 : dt;
    p = calm ? Math.round(target) : p + (target - p) * (1 - Math.exp(-dt * 7));
    const i = Math.floor(p), a = POSES[i], b = POSES[Math.min(i + 1, POSES.length - 1)], f = smoothstep(p - i, 0.14, 0.86);
    for (const k in base) if (typeof base[k] === 'number') q[k] = lerp(a[k], b[k], f);
    q.rain = smoothstep(q.rain, 0.5, 1); // gone before the next scene's text arrives

    if (intro < 9) { const was = intro; intro += dt; if (was < 1.25 && intro >= 1.25) { shake = 0.45; dropCoin(); } if (intro > 3) intro = 9; }
    rim.intensity = 5 * Math.max(q.msg, q.rain);
    if (!drag.on) { drag.yaw += drag.vy; drag.vy *= Math.exp(-dt * 4); const back = Math.exp(-dt * 1.6); const turns = Math.round(drag.yaw / (2 * Math.PI)) * 2 * Math.PI; drag.yaw = turns + (drag.yaw - turns) * back; drag.tilt *= back; if (Math.abs(drag.vy) < 0.001 && Math.abs(drag.yaw - turns) < 0.01) drag.yaw -= turns; }
    const px = calm || narrow ? 0 : pointer.x, py = calm || narrow ? 0 : pointer.y;

    /* The door */
    shake *= Math.exp(-dt * 7);
    const jolt = Math.sin(time * 62) * shake;
    const hover = q.bank > 0.5 ? 0 : Math.sin(time * 0.9) * 0.045;
    rig.position.set((narrow ? q.mx : q.x) + jolt * 0.12, (narrow ? q.my : q.y) + hover, q.zoom ** 2.2 * camera.position.z * 1.1);
    rig.scale.setScalar(narrow ? q.ms : q.s);
    const turnable = active === SCAM || active === PRIVACY ? 0 : 1;
    rig.rotation.set(q.tilt + drag.tilt * turnable - py * 0.07, q.yaw + drag.yaw * turnable + px * 0.13, jolt * 0.05);
    rig.visible = p < 0.97 || p > 2.03; // you have flown through it, until it drops in between the banks
    if (p < 2.6) landed = false; else if (!landed && p > 2.8) { landed = true; if (!calm && p < 3.2) shake = 0.5; }
    at.copy(rig.position).project(camera); if (q.zoom < 0.01) { doorAt.x = Math.round((at.x + 1) / 2 * innerWidth); doorAt.y = Math.round((1 - at.y) / 2 * innerHeight); }

    /* Coins, and how far the door opens for them */
    const passing = [];
    const place = (c, z, size, opens = true, lift = 0) => {
      c.slot.visible = size > 0.01;
      c.slot.position.set(0, lift, z); c.slot.scale.setScalar(Math.max(size, 0.001));
      c.spin.rotation.y = 0.82 + Math.sin(time * 0.8 + z) * 0.12;
      if (c.slot.visible && opens) passing.push([z, Math.min(1, size * 1.4)]);
    };
    const ends = (z, from, to) => smoothstep(z, from, from + 0.9) * (1 - smoothstep(z, to - 1.2, to));
    const reach = narrow ? 3.25 : 4.5, line = q.bank > 0.5;
    const from = line ? 0.7 - reach : START, to = line ? reach - 0.5 : END, flowing = q.flow * (intro < 9 ? smoothstep(intro, 2, 3) : 1);
    stream.forEach((c, k) => { const z = from + (((time * 0.16 + 0.34 + k / 3) % 1)) * (to - from); place(c, z, ends(z, from, to) * flowing); });
    dropped.forEach((c) => { if (c.z <= END) c.z += dt * 7.5; place(c, c.z, c.z <= END ? ends(c.z, START, END) : 0); });
    let cz = q.coinZ;
    if (pushing) {
      push += dt * 1.5;
      const yellow = active === ANSWERS + 1, stop = active === ANSWERS + 3 ? -0.95 : -0.62;
      if (yellow) { const t = Math.min(push / 1.3, 1); cz = t < 0.62 ? lerp(q.coinZ, 4.5, ease(t / 0.62)) : lerp(-4.6, q.coinZ, ease((t - 0.62) / 0.38)); if (t === 1) pushing = false; }
      else {
        if (push < 0.3) cz = lerp(q.coinZ, stop, (push / 0.3) ** 2);
        else { if (push - dt * 1.5 < 0.3) { shake = active === ANSWERS + 3 ? 1.3 : 0.9; jolted(words[active - ANSWERS], active === ANSWERS + 3 ? 26 : 18); } cz = lerp(stop, q.coinZ, 1 - Math.exp(-(push - 0.3) * 5)); }
        if (push > 1.3) pushing = false;
      }
    }
    const gap = DEPTH + 2 * BEVEL + 0.012 + q.spread, slabZ = (k) => (1.5 - k) * gap;
    const lifts = slabs.map((_, k) => ease(q.lay * clamp(1 - Math.abs(p - LAYERS - slabOf(k)) * 1.5, 0, 1)));
    if (q.lay > 0.01) {
      // One coin goes through the four questions as you scroll.
      const u = p - LAYERS, n = clamp(Math.floor(u), 0, 2), z = u < 0 ? slabZ(3) + u * 3.4 : u > 3 ? slabZ(0) + (u - 3) * 4 : lerp(slabZ(slabOf(n)), slabZ(slabOf(n + 1)), smoothstep(u - n, 0.2, 0.8));
      place(checked, z, q.lay, true, Math.max(...lifts) * 0.42);
    } else place(checked, cz, q.coin * ends(cz, -5.2, 5.2), active < ANSWERS + 2);

    slabs.forEach((s, k) => {
      const on = lifts[k], z = slabZ(k);
      const coinHere = passing.reduce((most, [cz, size]) => Math.max(most, Math.exp(-(((cz - z) / 0.78) ** 4)) * size), 0);
      const open = Math.max(q.open, coinHere * 0.15) * (1 - q.twist);
      // Opening: the slabs fly in one after another and clap together.
      const come = intro < 9 ? outBack(clamp((intro - 0.1 - (3 - k) * 0.17) / 0.62, 0, 1)) : 1;
      s.g.visible = come > 0;
      s.g.position.set(0, on * 0.42, z + (1 - come) * 5);
      s.g.rotation.z = q.twist * k * (Math.PI / 3) + (1 - come) * (k % 2 ? 1.6 : -1.6);
      s.g.scale.setScalar((1 + on * 0.06) * clamp(come * 1.6, 0.001, 1));
      s.sides[0].position.set(NORMAL.x * open, NORMAL.y * open, 0); s.sides[1].position.set(-NORMAL.x * open, -NORMAL.y * open, 0);
      s.mat.color.copy(white.copy(s.tint).lerp(lit, on));
    });

    /* Messages */
    chats.visible = q.msg > 0.01;
    if (chats.visible) {
      chats.position.set(narrow ? 0 : halfW * 0.5, narrow ? 1.2 : 0, 0); chats.scale.setScalar(narrow ? Math.min(0.74, halfW / 2.25) : Math.min(1, halfW / 5));
      messages.forEach((m, k) => {
        m.angle += ((m.turned ? Math.PI : 0) - m.angle) * (calm ? 1 : 1 - Math.exp(-dt * 7));
        const s = smoothstep(q.msg, 0.3 + k * 0.1, 0.8 + k * 0.1), side = k % 2 ? 1 : -1;
        m.g.position.set(side * 0.24, (1 - k) * 1.5 + Math.sin(time * 0.8 + k * 2) * 0.05 - (1 - s) * 5, Math.sin(m.angle) * 0.9 + k * 0.12);
        m.g.rotation.set(m.angle - py * 0.12, -0.3 + px * 0.2, side * 0.035);
      });
    }

    /* Banks: the scammer's account becomes "their bank" in the next scene */
    const yaw = POSES[BETWEEN].yaw, away = reach * (narrow ? POSES[BETWEEN].ms : POSES[BETWEEN].s);
    const pour = p < BETWEEN ? 1 - ease(q.bank) : 0, here = p < BETWEEN ? Math.max(smoothstep(q.rain, 0, 0.7), q.bank) : ease(q.bank);
    const by = narrow ? POSES[BETWEEN].my : POSES[BETWEEN].y, stand = (narrow ? POSES[BETWEEN].ms : POSES[BETWEEN].s);
    banks[0].visible = q.bank > 0.01; banks[1].visible = here > 0.01;
    banks[0].position.set(-Math.sin(yaw) * away - (1 - ease(q.bank)) * 4, by, -Math.cos(yaw) * away);
    banks[1].position.set(lerp(Math.sin(yaw) * away, narrow ? 0 : halfW * 0.55, pour), lerp(by, narrow ? 0.3 : -1.55, pour) - (p < BETWEEN ? (1 - here) * 4 : 0), lerp(Math.cos(yaw) * away, 0, pour));
    banks[0].scale.setScalar(stand); banks[1].scale.setScalar(lerp(stand, narrow ? 0.62 : 1.25, pour) * (p < BETWEEN ? 1 : Math.max(0.001, here)));
    if (p > BETWEEN) banks[0].scale.setScalar(stand * Math.max(0.001, here));
    banks.forEach((g) => { g.rotation.set(0.1, 0.12 - 0.42 * pour + px * 0.1, 0); });

    /* Falling coins */
    rain.visible = q.rain > 0.01;
    if (rain.visible) {
      const hx = touched ? pointer.x * halfW : 99, hy = pointer.y * (halfW / camera.aspect);
      drops.forEach((d, k) => {
        // A funnel: wide at the top, narrowing into the roof of the bank.
        const roof = banks[1].position.y + 1.2 * banks[1].scale.y, top = halfW / camera.aspect + 0.6;
        const down = clamp((top - d.y) / (top - roof), 0, 1), x = lerp(narrow ? lerp(-halfW, halfW, d.x) : lerp(halfW * 0.1, halfW, d.x), banks[1].position.x + (d.x - 0.5) * 0.7 * banks[1].scale.x, down ** 1.7);
        if (!calm) {
          const ex = x + d.dx - hx, ey = d.y - hy, dist = Math.hypot(ex, ey) + 0.01, force = Math.max(0, 1.5 - dist) * 26;
          d.vx += (ex / dist * force - d.dx * 2.2) * dt; d.vy += (ey / dist) * force * dt;
          d.vx *= Math.exp(-dt * 2.2); d.vy *= Math.exp(-dt * 2.2);
          d.dx += d.vx * dt; d.y += (d.vy - d.fall * (1.1 + down * 2.2)) * dt; d.rx += (d.w + d.vy * 0.8) * dt; d.rz += (d.w * 0.6 + d.vx * 0.8) * dt;
          if (d.y < roof - 0.25) { d.y = top; d.dx = d.vx = d.vy = 0; } else if (d.y > top) d.y = top;
        }
        dummy.position.set(x + d.dx, d.y, lerp(d.z, 0, down)); dummy.rotation.set(d.rx, 0, d.rz);
        dummy.scale.setScalar(Math.max(0.001, d.s * q.rain * (narrow ? 0.46 : 0.74) * (1 - 0.3 * down) * smoothstep(d.y, roof - 0.25, roof + 0.1) * (1 - smoothstep(d.y, top - 1.35, top - 0.75))));
        dummy.updateMatrix(); rain.setMatrixAt(k, dummy.matrix);
      });
      rain.instanceMatrix.needsUpdate = true;
    }

    const showTags = smoothstep(q.bank, 0.85, 1);
    tagAt(tags[0], banks[0], -1.12 * stand, showTags); tagAt(tags[1], rig, -(narrow ? 0.74 : 1.5), showTags); tagAt(tags[2], banks[1], -1.12 * stand, showTags);
    tagAt(tags[3], banks[1], narrow ? -0.72 : -1.36, smoothstep(q.rain, 0.8, 1));

    /* Phone and score */
    phone.visible = score.visible = q.phone > 0.01;
    if (phone.visible) {
      if (sent) { sent += dt * (calm ? 9 : 0.5); if (!sending) sent = Math.min(sent, READY); else if (sent > 1.25) { sent = 0.001; sending = false; } }
      const size = narrow ? 0.56 : 0.98, phx = narrow ? -0.62 : 1.55, phy = narrow ? 1.35 : 0;
      phone.position.set(phx, phy - (1 - q.phone) * 6, 0); phone.scale.setScalar(size);
      phone.rotation.set(0.06 - py * 0.1 + drag.tilt, 0.42 + px * 0.2 + drag.yaw, 0.05);
      notes.forEach(({ n, i: k }) => { n.position.z = 0.2 + Math.max(0, Math.sin(clamp(sent * 3.4 - k * 0.22, 0, 1) * Math.PI)) * 0.26; });
      const go = sent <= READY ? ease(clamp((sent - 0.28) / 0.3, 0, 1)) * 0.44 : lerp(0.44, 1, ease(clamp((sent - READY) / 0.34, 0, 1)));
      score.position.set(lerp(phx, rig.position.x, go), lerp(phy, rig.position.y, go) - (1 - q.phone) * 6 + Math.sin(go * Math.PI) * 0.5 * size, 0.75 - Math.max(0, go - 0.44) * 1.2);
      score.rotation.set(0, 0.25 - go * 0.3, Math.sin(go * Math.PI) * -0.18);
      score.scale.setScalar(Math.max(0.001, size * 0.86 * smoothstep(sent, 0.16, 0.32) * (1 - smoothstep(go, 0.8, 1) * 0.95)));
      const gulp = smoothstep(go, 0.6, 0.85) * (1 - smoothstep(sent, 0.98, 1.15)) * 0.17;
      if (gulp) for (const s of slabs) { s.sides[0].position.set(NORMAL.x * gulp, NORMAL.y * gulp, 0); s.sides[1].position.set(-NORMAL.x * gulp, -NORMAL.y * gulp, 0); }
    }
    renderer.render(scene, camera);
  }
  resize();
  addEventListener('resize', resize);
  return frame;
}

/* ---------- Start ---------- */
measure();
await Promise.race([Promise.all([document.fonts.load('700 40px Flex', 'A'), document.fonts.load('700 40px Flex', '₹')]), new Promise((ok) => setTimeout(ok, 2500))]).catch(() => {});
fitWords();
measure();
let frame = null;
try { frame = world(); } catch (err) { console.error(err); document.documentElement.classList.add('nogl'); }
addEventListener('resize', () => { measure(); fitWords(); });
new ResizeObserver(measure).observe($('main'));
let last = performance.now();
(function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000 || 0));
  last = now;
  const story = storyAt(scrollY);
  paintPage(story);
  frame?.(dt, story);
})(last);
