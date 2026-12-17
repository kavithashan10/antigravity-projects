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
const base = { x: 2.55, y: 0, s: 1.2, mx: 0, my: 1.28, ms: 0.62, yaw: 0.68, tilt: 0.22, spread: 0, open: 0, twist: 0, flow: 0, coin: 0, coinZ: -1.42, msg: 0, rain: 0, bank: 0, lay: 0, phone: 0, zoom: 0, bg: C.lilac, dark: 0 };
const pose = (o) => ({ ...base, ...o });
const layer = { spread: 0.72, lay: 1, yaw: 0.92, tilt: 0.26, s: 0.94, x: 2.95, ms: 0.54, my: 1.48 };
const verdict = { x: 1.5, y: 0.3, s: 1.08, my: 1.0, ms: 0.62, yaw: 0.96, tilt: 0.22 };
const POSES = [
  pose({ flow: 1, yaw: 0.68, tilt: 0.22, x: 2.55, y: 0 }),
  pose({ msg: 1, bg: C.aubergine, dark: 1, x: 0, y: 0, mx: 0, my: 0, ms: 1, yaw: 0, tilt: 0, open: 1.35, zoom: 1 }),
  pose({ rain: 1, bg: C.aubergine, dark: 1, x: 0, y: 6.4, s: 0.76, my: 5.2, ms: 0.28, yaw: 0.98, tilt: 0.04 }),
  pose({ bank: 1, x: 0, y: -1.05, s: 0.76, my: -0.78, ms: 0.28, yaw: 0.98, tilt: 0.04, bg: '#c9b0db' }),
  pose(layer), pose(layer), pose(layer), pose(layer),
  pose({ ...verdict, flow: 1, bg: '#35b36b' }),
  pose({ ...verdict, coin: 1, coinZ: -1.42, open: 0.06, bg: '#f6bd2c' }),
  pose({ ...verdict, coin: 1, coinZ: -1.35, bg: C.red, dark: 1 }),
  pose({ ...verdict, coin: 1, coinZ: -1.45, twist: 1, bg: '#8a1450', dark: 1 }),
  pose({ phone: 1, x: 4.55, y: 0, s: 0.76, mx: 0.86, my: 1.25, ms: 0.4, yaw: 0.88, bg: C.pale }),
  pose({ yaw: Math.PI * 2, tilt: 0, s: 1.24, x: 2.75, y: 0.12, ms: 0.66, my: 1.18 }),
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
const words = $$('#words b'), says = $$('.says > div'), picks = $$('.pick button'), questions = $$('.qs li'), live = $('#live');
const say = (msg) => { live.textContent = ''; requestAnimationFrame(() => { live.textContent = msg; }); };
picks.forEach((b, i) => {
  b.addEventListener('click', () => goTo(ANSWERS + i));
  b.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const next = (i + (e.key === 'ArrowRight' ? 1 : 3)) % 4;
    picks[next].focus();
    goTo(ANSWERS + next);
  });
});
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
  const burst = i >= LAYERS + 3 && i <= ANSWERS + 3, flood = $('#flood').style;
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

  // Studio softboxes, used only for reflections (kept soft so front #200e28 aubergine stays deep).
  const studio = new THREE.Scene();
  const panel = (color, power, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m);
  };
  studio.background = new THREE.Color('#6f5884').multiplyScalar(0.45);
  panel('#f5ebff', 5.2, 5, 5, -5, 7, 4); panel('#ffffff', 4.2, 2, 9, 8, 1, 3); panel('#ffe2b0', 3.4, 8, 2, 0, -7, 4); panel('#e3c8ff', 5.5, 2, 8, -8, 0, -2);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studio, 0.04).texture;
  scene.environmentIntensity = 0.56;
  pmrem.dispose();

  const sun = new THREE.DirectionalLight('#fff6ea', 2.55);
  sun.position.set(-4, 6.5, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(1024);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 8, bottom: -8, near: 1, far: 28 });
  sun.shadow.radius = 10; sun.shadow.blurSamples = 10; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  scene.add(sun, new THREE.AmbientLight('#e9d8ff', 0.48));
  const rim = new THREE.DirectionalLight('#e3c8ff', 0); rim.position.set(5.5, 3.5, -4.5); scene.add(rim);
  const rainLight = new THREE.DirectionalLight('#ffe4a3', 0); rainLight.position.set(2, 6, 4); scene.add(rainLight);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(44, 26), new THREE.ShadowMaterial({ color: '#150619', opacity: 0.16 }));
  wall.position.z = -5; wall.receiveShadow = true;
  scene.add(wall);

  const plastic = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, clearcoat: 0.68, clearcoatRoughness: 0.22, ...o });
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
  const slabTints = ['#1b0924', '#4a2a5c', '#7d5894', '#a883bf'].map((c) => new THREE.Color(c));
  const lit = new THREE.Color('#f7ecff');
  const slabs = slabTints.map((tint, i) => {
    const g = new THREE.Group();
    const mat = i === 0 ? plastic(tint, { roughness: 0.48, clearcoat: 0.26, clearcoatRoughness: 0.34 }) : plastic(tint);
    const sides = halves.map((geo) => { const m = mesh(geo, mat, g); m.userData.slab = i; return m; });
    if (i === 0 || i === 3) {
      const foldMat = plastic(i ? C.lilac : C.fold, i === 0 ? { roughness: 0.44, clearcoat: 0.32 } : {});
      folds.forEach((geo, k) => mesh(geo, foldMat, sides[k], 0, 0, (i ? -1 : 1) * (DEPTH / 2 + BEVEL + 0.003)).userData.slab = i);
    }
    rig.add(g);
    return { g, mat, sides, tint, lift: 0 };
  });
  const coinLight = new THREE.PointLight('#ffe8b3', 0, 2.2, 2);
  rig.add(coinLight);

  /* Coins lie flat in the slot between the halves. */
  const face = (draw, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; };
  const coinArt = (bg, rim, sign, soft = false) => (g, w) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, w);
    if (soft) { g.shadowColor = rim; g.shadowBlur = 4; }
    g.strokeStyle = rim; g.lineWidth = w * 0.022; g.beginPath(); g.arc(w / 2, w / 2, w * 0.415, 0, 7); g.stroke();
    g.fillStyle = sign; g.font = `760 ${w * 0.62}px Flex, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const m = g.measureText('₹');
    g.fillText('₹', w / 2, w / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  };
  const coinMap = face(coinArt('#f4b52e', '#d98f12', '#8a4a06'), 512, 512); coinMap.colorSpace = THREE.SRGBColorSpace;
  const coinBump = face(coinArt('#777', '#fff', '#fff', true), 512, 512);
  const gold = { metalness: 0.56, roughness: 0.28, clearcoat: 0.62, clearcoatRoughness: 0.18 };
  const edgeMat = plastic('#e59d1a', gold), faceMat = plastic('#fff', { ...gold, map: coinMap, bumpMap: coinBump, bumpScale: 0.055 });
  const coinGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.1, 64), rimGeo = new THREE.TorusGeometry(0.595, 0.034, 10, 64).rotateX(Math.PI / 2);
  const coinMats = [edgeMat, faceMat, faceMat];
  function coin(parent = rig) {
    const slot = new THREE.Group(), spin = new THREE.Group();
    slot.rotation.z = Math.atan2(-NORMAL.x, NORMAL.y);
    mesh(coinGeo, coinMats, spin); mesh(rimGeo, edgeMat, spin, 0, 0.05); mesh(rimGeo, edgeMat, spin, 0, -0.05);
    spin.traverse((o) => { o.userData.coin = true; });
    slot.add(spin); parent.add(slot);
    return { slot, spin };
  }
  const stream = Array.from({ length: 3 }, () => coin(rig));
  const dropped = Array.from({ length: 4 }, () => ({ ...coin(rig), z: 99, hold: 0 }));
  const checked = coin(rig);
  const bankLine = new THREE.Group(); scene.add(bankLine);
  const bankWaitCoin = coin(bankLine);
  const bankOutCoin = coin(bankLine);
  const START = -3.3, END = 3.4;

  /* Scam messages: chat bubbles with incoming tail on front, truth warnings on back. */
  const chatShape = new THREE.Shape();
  {
    const hw = 1.75, hh = 0.58, r = 0.18;
    chatShape.moveTo(-hw + r, hh);
    chatShape.lineTo(hw - r, hh);
    chatShape.quadraticCurveTo(hw, hh, hw, hh - r);
    chatShape.lineTo(hw, -hh + r);
    chatShape.quadraticCurveTo(hw, -hh, hw - r, -hh);
    chatShape.lineTo(-hw + 0.56, -hh);
    chatShape.quadraticCurveTo(-hw + 0.34, -hh, -hw + 0.16, -hh - 0.16);
    chatShape.quadraticCurveTo(-hw + 0.24, -hh + 0.02, -hw + 0.11, -hh + 0.04);
    chatShape.quadraticCurveTo(-hw, -hh + 0.07, -hw, -hh + r);
    chatShape.lineTo(-hw, hh - r);
    chatShape.quadraticCurveTo(-hw, hh, -hw + r, hh);
  }
  const chatHalf = toCreasedNormals(new THREE.ExtrudeGeometry(chatShape, { depth: 0.068, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3 }).translate(0, 0, -0.034), 0.5);
  const bubble = (text, ink, size = 60, tag = '', tagColor = '#6e4b84') => face((g, w) => {
    if (tag) { g.fillStyle = tagColor; g.font = '600 36px Flex, sans-serif'; g.textBaseline = 'middle'; g.fillText(tag, 60, 62); }
    g.fillStyle = ink; g.font = `560 ${size}px Flex, sans-serif`; g.textBaseline = 'middle';
    const lines = [''];
    for (const word of text.split(' ')) { const next = `${lines.at(-1)} ${word}`.trim(); if (g.measureText(next).width > w - 120) lines.push(word); else lines[lines.length - 1] = next; }
    lines.forEach((l, i) => g.fillText(l, 60, (tag ? 204 : 170) + (i - (lines.length - 1) / 2) * size * 1.18));
  }, 1024, 340);
  const label = (tex, w, h) => { tex.colorSpace = THREE.SRGBColorSpace; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false })); };
  const chats = new THREE.Group(); scene.add(chats);
  const messages = [
    ['Hi Arjun, this is Rahul. This is my new number.', 'A number you have never saved'],
    ['I’m at the hospital with Dad. I need ₹15,000. Urgent!', 'Rushed, and asking for money'],
    ['My UPI isn’t working. Please send it to this ID.', 'The account belongs to Suresh Kumar'],
  ].map(([story, truth], i) => {
    const g = new THREE.Group();
    const front = mesh(chatHalf, plastic(i === 1 ? '#d8bfe9' : C.pale), g, 0, 0, 0.036);
    const back = mesh(chatHalf, plastic('#c42114', { roughness: 0.42, clearcoat: 0.4 }), g, 0, 0, -0.036);
    const a = label(bubble(story, C.aubergine, 58, i ? `Rahul (new) · 9:${47 + i * 2} pm` : 'Unknown number · 9:47 pm'), 3.5, 1.16);
    const b = label(bubble(truth, '#ffffff', 66, `Warning ${i + 1} of 3`, '#ffd6d2'), 3.5, 1.16);
    a.position.z = 0.095; b.position.z = -0.095; b.rotation.set(Math.PI, 0, 0);
    g.add(a, b); for (const part of [a, b, front, back]) part.userData.msg = i;
    chats.add(g);
    return { g, turned: false, angle: 0 };
  });

  /* Falling bright gold coins that pour into the scammer's account. */
  const RAIN = innerWidth < 820 ? 28 : 46;
  const rain = new THREE.InstancedMesh(coinGeo, coinMats, RAIN);
  rain.frustumCulled = false; rain.castShadow = false; scene.add(rain);
  const r = (a, b) => a + Math.random() * (b - a);
  const drops = Array.from({ length: RAIN }, (_, k) => ({
    x: Math.random(), u: (k + Math.random() * 0.7) / RAIN, z: r(-2.2, 0.6),
    vx: 0, vu: 0, dx: 0, fall: r(0.32, 0.62), rx: r(0, 6), rz: r(0, 6), w: r(-1.1, 1.1), s: r(0.62, 1.02)
  }));

  /* Two banks + payment bridge + pre-move check arc. */
  let scammerCore = null;
  function bank(color, hasCore = false) {
    const g = new THREE.Group(), m = plastic(color);
    mesh(new RoundedBoxGeometry(2.3, 0.2, 1.1, 3, 0.05), m, g, 0, -0.85); mesh(new RoundedBoxGeometry(2, 0.18, 0.95, 3, 0.05), m, g, 0, -0.67);
    for (const x of [-0.72, -0.24, 0.24, 0.72]) mesh(new THREE.CylinderGeometry(0.115, 0.135, 1.1, 24), m, g, x, -0.04, 0.2);
    const coreMat = plastic(C.fold, hasCore ? { emissive: '#f4b52e', emissiveIntensity: 0 } : {});
    mesh(new THREE.BoxGeometry(1.6, 1.1, 0.4), coreMat, g, 0, -0.04, -0.2);
    if (hasCore) scammerCore = coreMat;
    mesh(new RoundedBoxGeometry(2.1, 0.2, 1, 3, 0.05), m, g, 0, 0.6);
    const roof = new THREE.Shape([[-1.15, 0], [1.15, 0], [0, 0.62]].map(([x, y]) => new THREE.Vector2(x, y)));
    mesh(new THREE.ExtrudeGeometry(roof, { depth: 0.9, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 3 }), m, g, 0, 0.74, -0.45);
    scene.add(g);
    return g;
  }
  const banks = [bank(C.pale), bank('#8a64a1', true)];

  const bridge = new THREE.Group(); scene.add(bridge);
  mesh(new RoundedBoxGeometry(1, 0.16, 0.76, 3, 0.03), plastic('#56356b'), bridge);
  mesh(new RoundedBoxGeometry(1, 0.05, 0.46, 2, 0.015), plastic(C.pale), bridge, 0, 0.08);
  mesh(new RoundedBoxGeometry(1, 0.04, 0.14, 2, 0.012), plastic('#e59d1a', gold), bridge, 0, 0.115);

  // Lookup signal arc between Zavera and Their bank ("checks the account waiting at the other end").
  const arcRailMat = new THREE.MeshBasicMaterial({ color: '#ecdff5', transparent: true, opacity: 0.48 });
  const arcCurve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.2, 0), new THREE.Vector3(0, 2.55, 1.5), new THREE.Vector3(0, 0.25, 3));
  const arcTube = new THREE.Mesh(new THREE.TubeGeometry(arcCurve, 28, 0.036, 8, false), arcRailMat);
  bankLine.add(arcTube);
  const arcPt = new THREE.Vector3();
  const probe = new THREE.Group();
  const probeMat = plastic('#f4b52e', { emissive: '#f4b52e', emissiveIntensity: 0.35 });
  mesh(new THREE.TorusGeometry(0.18, 0.042, 10, 28), probeMat, probe);
  mesh(new THREE.SphereGeometry(0.08, 16, 12), plastic('#f7effc', { emissive: '#f7effc', emissiveIntensity: 0.4 }), probe);
  bankLine.add(probe);

  /* The phone keeps the words behind a shield; only the score leaves. */
  const phone = new THREE.Group(); scene.add(phone);
  const phoneBody = mesh(new RoundedBoxGeometry(1.9, 3.9, 0.24, 6, 0.11), plastic(C.aubergine), phone);
  const screen = label(face((g, w, h) => {
    g.fillStyle = '#3a2148'; g.beginPath(); g.roundRect(0, 0, w, h, 60); g.fill();
    g.strokeStyle = 'rgba(236, 223, 245, 0.48)'; g.lineWidth = 6; g.beginPath(); g.roundRect(22, 22, w - 44, h - 44, 44); g.stroke();
    g.fillStyle = C.lilac; g.font = '600 44px Flex, sans-serif'; g.fillText('Messages', 48, 102);
  }, 600, 1260), 1.72, 3.7); screen.position.z = 0.125; phone.add(screen);
  const lockGroup = new THREE.Group(); lockGroup.position.set(0.6, 1.5, 0.16);
  mesh(new RoundedBoxGeometry(0.2, 0.16, 0.06, 2, 0.02), edgeMat, lockGroup, 0, -0.04);
  mesh(new THREE.TorusGeometry(0.065, 0.02, 8, 20, Math.PI), edgeMat, lockGroup, 0, 0.04);
  phone.add(lockGroup);
  const scanMat = plastic('#f4b52e', { emissive: '#f4b52e', emissiveIntensity: 0.35 });
  const scanBar = mesh(new RoundedBoxGeometry(1.56, 0.055, 0.045, 2, 0.018), scanMat, phone, 0, 1.1, 0.305);
  scanBar.castShadow = false;
  const shieldRim = mesh(new RoundedBoxGeometry(1.66, 3.45, 0.035, 4, 0.08), new THREE.MeshPhysicalMaterial({ color: C.pale, transparent: true, opacity: 0.14, depthWrite: false, roughness: 0.15, clearcoat: 0.8 }), phone, 0, -0.05, 0.335);
  shieldRim.castShadow = false;
  const notes = [['This is Rahul. My new number.', 0.85, C.pale], ['I need ₹15,000. Urgent!', -0.1, '#d8bfe9'], ['Please send it to this ID.', -1.05, C.pale]].map(([text, y, c], i) => {
    const mat = plastic(c, { emissive: '#f4b52e', emissiveIntensity: 0 });
    const n = mesh(new RoundedBoxGeometry(1.5, 0.74, 0.1, 4, 0.05), mat, phone, 0, y, 0.19);
    const t = label(face((g) => {
      g.fillStyle = C.aubergine; g.font = '600 62px Flex, sans-serif'; g.textBaseline = 'middle';
      const w = text.split(' '), cut = Math.ceil(w.length / 2);
      g.fillText(w.slice(0, cut).join(' '), 44, 105); g.fillText(w.slice(cut).join(' '), 44, 183);
    }, 600, 288), 1.5, 0.72); t.position.z = 0.053; n.add(t);
    return { n, mat, y, i };
  });
  const score = new THREE.Group(); scene.add(score);
  mesh(new RoundedBoxGeometry(0.98, 0.82, 0.2, 5, 0.09), plastic(C.red), score);
  const num = label(face((g) => { g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '760 190px Flex, sans-serif'; g.fillText('72', 190, 205); g.font = '600 56px Flex, sans-serif'; g.fillText('score', 190, 272); }, 380, 320), 0.98, 0.82); num.position.z = 0.105; score.add(num);
  const READY = 0.6;
  let sent = 0, sending = false, calmTimer = 0;

  /* ---------- Touch, drag, keyboard and buttons ---------- */
  const pointer = new THREE.Vector2(0, 0), ray = new THREE.Raycaster();
  const drag = { on: false, moved: 0, x: 0, y: 0, yaw: 0, tilt: 0, vy: 0 };
  let touched = false, push = 0, pushing = false, shake = 0, hitTilt = 0, time = 0, msgCycle = 0;
  const pickAt = (e) => {
    pointer.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
    ray.setFromCamera(pointer, camera);
    return ray.intersectObjects([rig, chats, phone, score].filter((o) => o.visible), true).find((h) => { for (let o = h.object; o; o = o.parent) if (!o.visible) return false; return true; })?.object;
  };
  const dropCoin = () => {
    const c = dropped.find((d) => d.z > END) ?? dropped[0];
    if (calm) { c.z = 0; c.hold = 0.9; } else { c.z = START; c.hold = 0; }
  };
  const turn = (i) => {
    messages[i].turned = !messages[i].turned;
    flipLabel();
    say(`Message ${i + 1}: ${messages[i].turned ? 'truth shown' : 'scam message shown'}.`);
  };
  const flipLabel = () => { $('#flip').textContent = messages.every((m) => m.turned) ? 'Turn them back' : 'Turn the messages over'; };
  const sendScore = () => {
    if (sent >= READY || calm) { sending = true; if (calm) { sent = 0.84; calmTimer = 0.9; } say('Risk score 72 sent into Zavera; messages stay on phone.'); }
  };
  const tryDoor = () => {
    if (calm) { say(active === ANSWERS + 1 ? 'Yellow check passes after confirmation.' : 'Door locked against payment.'); return; }
    if (!pushing) { pushing = true; push = 0; }
  };
  const jolted = (el, by) => el.animate([{ translate: '0 0' }, { translate: `${by}px ${-by / 3}px` }, { translate: `${-by * 0.6}px ${by / 4}px` }, { translate: `${by * 0.3}px 0` }, { translate: '0 0' }], { duration: 360, easing: 'ease-out' });

  $('#drop').addEventListener('click', () => { dropCoin(); say('Coin dropped through Zavera.'); });
  $('#flip').addEventListener('click', () => {
    const to = !messages.every((m) => m.turned);
    messages.forEach((m) => { m.turned = to; });
    flipLabel();
    say(to ? 'All three scam signals revealed.' : 'All three messages turned back.');
  });
  $('#send').addEventListener('click', sendScore);

  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const dir = e.key === 'ArrowRight' ? 1 : -1;
      if (calm) drag.yaw += dir * 0.32; else drag.vy += dir * 0.09;
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      drag.tilt = clamp(drag.tilt + (e.key === 'ArrowUp' ? -0.14 : 0.14), -0.8, 0.8);
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (active === SCAM) { turn(msgCycle % 3); msgCycle++; }
      else if (active === PRIVACY) sendScore();
      else if (active >= LAYERS && active < ANSWERS) goTo(LAYERS + ((active - LAYERS + 1) % 4));
      else if (active > ANSWERS && active < PRIVACY) tryDoor();
      else { dropCoin(); say('Coin dropped through Zavera.'); }
    }
  });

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
    if (now === ANSWERS + 2 || now === ANSWERS + 3) {
      setTimeout(() => { if (active === now) tryDoor(); }, 320);
    }
    if (now === PRIVACY) { sent = calm ? READY : 0.001; sending = false; calmTimer = 0; }
  };

  /* ---------- Frame ---------- */
  let narrow = false, halfW = 5, halfH = 3.2, quality = 1, slow = 0;
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75) * quality);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Keep the composition inside squarish windows by stepping back a little.
    narrow = w <= 820 || w <= h;
    wall.visible = !narrow;
    phoneBody.castShadow = !narrow;
    camera.position.z = narrow ? 12 : 12 * Math.max(1, 1.62 / camera.aspect);
    camera.updateProjectionMatrix();
    halfH = Math.tan(Math.PI / 12) * camera.position.z;
    halfW = halfH * camera.aspect;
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
    if (slow === 45 && quality > 0.65) { quality -= 0.15; slow = 0; resize(); }
    time += calm ? 0 : dt;
    p = calm ? Math.round(target) : p + (target - p) * (1 - Math.exp(-dt * 8));
    const i = Math.floor(p), a = POSES[i], b = POSES[Math.min(i + 1, POSES.length - 1)], f = smoothstep(p - i, 0.12, 0.88);
    for (const k in base) if (typeof base[k] === 'number') q[k] = lerp(a[k], b[k], f);
    q.rain = smoothstep(q.rain, 0.5, 1); // gone before the next scene's text arrives

    if (intro < 9) { const was = intro; intro += dt; if (was < 1.15 && intro >= 1.15) { shake = 0.45; dropCoin(); } if (intro > 3) intro = 9; }
    rim.intensity = 4.6 * Math.max(q.msg, q.rain);
    rainLight.intensity = 1.6 * q.rain;
    wall.material.opacity = lerp(0.16, 0.10, smoothstep(p, 12.2, 13));
    if (!drag.on) {
      drag.yaw += drag.vy; drag.vy *= Math.exp(-dt * 4);
      const back = Math.exp(-dt * (calm ? 12 : 1.6)), turns = Math.round(drag.yaw / (2 * Math.PI)) * 2 * Math.PI;
      if (!calm) { drag.yaw = turns + (drag.yaw - turns) * back; drag.tilt *= back; }
      if (Math.abs(drag.vy) < 0.001 && Math.abs(drag.yaw - turns) < 0.01) drag.yaw -= turns;
    }
    const px = calm || narrow ? 0 : pointer.x, py = calm || narrow ? 0 : pointer.y;

    /* The door */
    shake *= Math.exp(-dt * 7);
    hitTilt *= Math.exp(-dt * 6);
    const jolt = calm ? 0 : Math.sin(time * 62) * shake;
    const hover = q.bank > 0.5 ? 0 : Math.sin(time * 0.9) * 0.045;
    rig.position.set((narrow ? q.mx : q.x) + jolt * 0.12, (narrow ? q.my : q.y) + hover, q.zoom ** 2.2 * camera.position.z * 1.1);
    rig.scale.setScalar(narrow ? q.ms : q.s);
    const turnable = active === SCAM || active === PRIVACY ? 0 : 1;
    rig.rotation.set(q.tilt + drag.tilt * turnable - py * 0.07 - hitTilt, q.yaw + drag.yaw * turnable + px * 0.13, jolt * 0.05);
    rig.visible = p < 0.97 || p > 2.03; // you have flown through it, until it drops in between the banks
    if (p < 2.6) landed = false; else if (!landed && p > 2.8) { landed = true; if (!calm && p < 3.2) shake = 0.5; }
    at.copy(rig.position).project(camera); if (q.zoom < 0.01) { doorAt.x = Math.round((at.x + 1) / 2 * innerWidth); doorAt.y = Math.round((1 - at.y) / 2 * innerHeight); }

    /* Coins, and how far the door opens for them */
    const passing = [];
    const place = (c, z, size, opens = true, lift = 0) => {
      c.slot.visible = size > 0.01;
      c.slot.position.set(0, lift, z); c.slot.scale.setScalar(Math.max(size, 0.001));
      c.spin.rotation.x = Math.sin(time * 1.2 + z) * 0.06;
      c.spin.rotation.y = 0.82 + Math.sin(time * 0.8 + z) * 0.14;
      if (c.slot.visible && opens) passing.push([z, Math.min(1, size * 1.4)]);
    };
    const ends = (z, from, to) => smoothstep(z, from, from + 0.85) * (1 - smoothstep(z, to - 1.05, to));
    const reach = narrow ? 3.75 : 4.35, stand = narrow ? POSES[BETWEEN].ms : POSES[BETWEEN].s, away = reach * stand;
    const flowing = q.flow * (intro < 9 ? smoothstep(intro, 1.8, 2.8) : 1);
    let heroGlow = 0;
    stream.forEach((c, k) => {
      const z = START + (((time * 0.22 + 0.44 + k / 3) % 1)) * (END - START);
      place(c, z, ends(z, START, END) * flowing);
      if (flowing > 0.1) heroGlow = Math.max(heroGlow, Math.exp(-(z * z * 2.2)) * flowing);
    });
    dropped.forEach((c) => {
      if (calm) { if (c.hold > 0) { c.hold = Math.max(0, c.hold - dt); place(c, 0, c.hold > 0 ? 1 : 0); } else c.slot.visible = false; }
      else { if (c.z <= END) c.z += dt * 6.8; place(c, c.z, c.z <= END ? ends(c.z, START, END) : 0); }
    });

    let cz = q.coinZ;
    if (pushing) {
      push += dt * 1.45;
      const yellow = active === ANSWERS + 1, stop = active === ANSWERS + 3 ? -0.92 : -0.68;
      if (yellow) {
        const t = Math.min(push / 1.75, 1);
        if (t < 0.28) cz = lerp(q.coinZ, -0.68, ease(t / 0.28));
        else if (t < 0.48) cz = -0.68;
        else if (t < 0.78) cz = lerp(-0.68, 3.6, ease((t - 0.48) / 0.3));
        else cz = lerp(-3.6, q.coinZ, ease((t - 0.78) / 0.22));
        if (t === 1) pushing = false;
      } else {
        if (push < 0.28) cz = lerp(q.coinZ, stop, (push / 0.28) ** 2);
        else {
          if (push - dt * 1.45 < 0.28) {
            shake = active === ANSWERS + 3 ? 1.3 : 0.95;
            hitTilt = active === ANSWERS + 3 ? 0.16 : 0.11;
            jolted(words[active - ANSWERS], active === ANSWERS + 3 ? 26 : 18);
          }
          cz = lerp(stop, q.coinZ, 1 - Math.exp(-(push - 0.28) * 5));
        }
        if (push > 1.3) pushing = false;
      }
    }

    const gap = DEPTH + 2 * BEVEL + 0.012 + q.spread, slabZ = (k) => (1.5 - k) * gap;
    const lifts = slabs.map((_, k) => ease(q.lay * clamp(1 - Math.abs(p - LAYERS - slabOf(k)) * 1.5, 0, 1)));
    let lightPow = heroGlow * 0.55;
    if (q.lay > 0.01) {
      // One coin goes through the four questions as you scroll.
      const u = p - LAYERS, n = clamp(Math.floor(u), 0, 2), z = u < 0 ? slabZ(3) + u * 3.4 : u > 3 ? slabZ(0) + (u - 3) * 4 : lerp(slabZ(slabOf(n)), slabZ(slabOf(n + 1)), smoothstep(u - n, 0.2, 0.8));
      place(checked, z, q.lay, true, Math.max(...lifts) * 0.42);
    } else {
      place(checked, cz, q.coin * ends(cz, -4.5, 4.5), active < ANSWERS + 2);
      if (q.coin > 0.05) lightPow = Math.max(lightPow, q.coin * 0.4);
    }

    /* Banks + level bridge + pre-move check arc */
    const bankYaw = 1.44;
    const pour = p < BETWEEN ? 1 - ease(q.bank) : 0, here = p < BETWEEN ? Math.max(smoothstep(q.rain, 0, 0.7), q.bank) : ease(q.bank);
    const by = narrow ? POSES[BETWEEN].my : POSES[BETWEEN].y;
    banks[0].visible = q.bank > 0.01; banks[1].visible = here > 0.01;
    banks[0].position.set(-Math.sin(bankYaw) * away - (1 - ease(q.bank)) * 4, by, -Math.cos(bankYaw) * away);
    banks[1].position.set(lerp(Math.sin(bankYaw) * away, narrow ? 0 : halfW * 0.54, pour), lerp(by, narrow ? 0.28 : -1.35, pour) - (p < BETWEEN ? (1 - here) * 4 : 0), lerp(Math.cos(bankYaw) * away, 0, pour));
    banks[0].scale.setScalar(stand); banks[1].scale.setScalar(lerp(stand, narrow ? 0.56 : 1.22, pour) * (p < BETWEEN ? 1 : Math.max(0.001, here)));
    if (p > BETWEEN) banks[0].scale.setScalar(stand * Math.max(0.001, here));
    banks.forEach((g) => { g.rotation.set(0.08, 0.1 - 0.36 * pour + px * 0.08, 0); });

    bridge.visible = q.bank > 0.02;
    if (bridge.visible) {
      bridge.position.set(0, by - 0.85 * stand, 0);
      bridge.rotation.set(0, bankYaw - Math.PI / 2, 0);
      bridge.scale.set(Math.max(0.001, away * 2 * ease(q.bank)), stand, stand);
    }

    let bankVerifyGlow = 0;
    bankLine.visible = q.bank > 0.02;
    if (bankLine.visible) {
      bankLine.position.set(0, by, 0);
      bankLine.rotation.set(0, bankYaw, 0);
      bankLine.scale.setScalar(stand);
      const bFrom = -(reach - 0.72), bTo = reach - 0.72, waitZ = -(reach * 0.52);
      const cyc = calm ? 0.42 : (time * 0.34) % 1;
      // 0..0.28 coin enters & waits before Zavera; 0.28..0.68 check pulse arcs to Their bank & back; 0.68..1 coin crosses to Their bank.
      const waitT = clamp(cyc / 0.28, 0, 1);
      const wz = cyc < 0.28 ? lerp(bFrom, waitZ, ease(waitT)) : cyc < 0.68 ? waitZ : lerp(waitZ, bTo, ease((cyc - 0.68) / 0.32));
      const wVis = ends(wz, bFrom, bTo) * q.bank;
      place(bankWaitCoin, wz, wVis, false, 0.14);
      if (cyc >= 0.65) passing.push([wz * 0.9, Math.min(1, wVis * 1.4)]);

      // Second staggered coin entering from Your bank while the first exits into Their bank.
      const oz = lerp(bFrom, waitZ, ease(clamp((cyc - 0.72) / 0.28, 0, 1)));
      const oVis = cyc > 0.72 ? ends(oz, bFrom, bTo) * q.bank : 0;
      place(bankOutCoin, oz, oVis, false, 0.14);

      // Update arc tube scale & lookup probe locked to arcCurve from Zavera -> Their bank.
      const arcSpan = bTo / 3;
      arcTube.scale.set(1, 1, arcSpan);
      arcRailMat.opacity = 0.48 * ease(q.bank);
      if (cyc >= 0.26 && cyc <= 0.7) {
        const u = cyc < 0.48 ? ease((cyc - 0.26) / 0.22) : 1 - ease((cyc - 0.48) / 0.22);
        arcCurve.getPoint(u, arcPt);
        probe.visible = true;
        probe.position.set(0, arcPt.y, arcPt.z * arcSpan);
        probe.rotation.y = time * 4;
        probe.scale.setScalar(q.bank * (0.9 + Math.sin(u * Math.PI) * 0.25));
        bankVerifyGlow = Math.exp(-(((cyc - 0.48) / 0.08) ** 2));
      } else {
        probe.visible = false;
      }
      if (cyc > 0.64 && cyc < 0.86) lightPow = Math.max(lightPow, Math.sin(((cyc - 0.64) / 0.22) * Math.PI) * 0.45);
    }
    if (scammerCore) scammerCore.emissiveIntensity = Math.max(q.rain * 0.28, bankVerifyGlow * 0.75 * q.bank);

    const introBreath = intro < 9 ? Math.sin(clamp((intro - 1.15) / 1.1, 0, 1) * Math.PI) * 0.08 : 0;
    coinLight.position.set(0, 0, 0);
    coinLight.intensity = lightPow;

    slabs.forEach((s, k) => {
      const on = lifts[k], z = slabZ(k) + on * 0.12;
      const coinHere = passing.reduce((most, [pcz, size]) => Math.max(most, Math.exp(-(((pcz - z) / 0.82) ** 4)) * size), 0);
      const open = Math.max(q.open, coinHere * 0.16 + introBreath) * (1 - q.twist);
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
      chats.position.set(narrow ? 0 : halfW * 0.52, narrow ? 1.32 : 0, 0); chats.scale.setScalar(narrow ? Math.min(0.66, halfW / 2.28) : Math.min(0.96, halfW / 5));
      messages.forEach((m, k) => {
        m.angle += ((m.turned ? Math.PI : 0) - m.angle) * (calm ? 1 : 1 - Math.exp(-dt * 8));
        const s = smoothstep(q.msg, 0.3 + k * 0.1, 0.8 + k * 0.1), side = k % 2 ? 1 : -1;
        m.g.position.set(side * 0.14 - 0.06, (1 - k) * 1.5 + Math.sin(time * 0.8 + k * 2) * 0.05 - (1 - s) * 5, Math.sin(m.angle) * 0.9 + k * 0.12);
        m.g.rotation.set(m.angle - py * 0.12, -0.28 + px * 0.2, side * 0.03);
      });
    }

    /* Falling bright gold coins */
    rain.visible = q.rain > 0.01;
    if (rain.visible) {
      const hx = touched ? pointer.x * halfW : 99, hy = pointer.y * halfH;
      const roof = banks[1].position.y + 1.15 * banks[1].scale.y, top = halfH - 0.22;
      drops.forEach((d, k) => {
        if (!calm) {
          d.u += (d.fall * (0.42 + d.u * 0.72)) * dt;
          if (d.u >= 1) { d.u -= 1; d.dx = d.vx = 0; }
        }
        const down = clamp(d.u, 0, 1);
        const dy = lerp(top, roof - 0.18, down);
        const spreadX = narrow ? lerp(-halfW * 0.88, halfW * 0.88, d.x) : lerp(halfW * 0.16, halfW * 0.96, d.x);
        const funnelX = lerp(spreadX, banks[1].position.x + (d.x - 0.5) * 0.6 * banks[1].scale.x, down ** 1.65);
        if (!calm) {
          const ex = funnelX + d.dx - hx, ey = dy - hy, dist = Math.hypot(ex, ey) + 0.01, force = Math.max(0, 1.3 - dist) * 18;
          d.vx += (ex / dist * force - d.dx * 2.6) * dt;
          d.vx *= Math.exp(-dt * 2.6);
          d.dx += d.vx * dt;
          d.rx += d.w * dt; d.rz += d.w * 0.65 * dt;
        }
        const fade = smoothstep(down, 0, 0.12) * (1 - smoothstep(down, 0.84, 1));
        dummy.position.set(funnelX + d.dx, dy, lerp(d.z, 0, down)); dummy.rotation.set(d.rx, 0, d.rz);
        dummy.scale.setScalar(Math.max(0.001, d.s * q.rain * (narrow ? 0.44 : 0.74) * (1 - 0.22 * down) * fade));
        dummy.updateMatrix(); rain.setMatrixAt(k, dummy.matrix);
      });
      rain.instanceMatrix.needsUpdate = true;
    }

    const showTags = smoothstep(q.bank, 0.85, 1);
    tagAt(tags[0], banks[0], -1.2 * stand, showTags); tagAt(tags[1], rig, -(narrow ? 0.72 : 1.48), showTags); tagAt(tags[2], banks[1], -1.2 * stand, showTags);
    tagAt(tags[3], banks[1], narrow ? -0.68 : -1.32, smoothstep(q.rain, 0.8, 1));

    /* Phone privacy shield, live pattern scan, and score departure */
    phone.visible = score.visible = q.phone > 0.01;
    if (phone.visible) {
      if (calm && sending) {
        calmTimer -= dt;
        if (calmTimer <= 0) { sent = READY; sending = false; }
      } else if (sent) {
        sent += dt * (calm ? 9 : 0.56);
        if (!sending) sent = Math.min(sent, READY);
        else if (sent > 1.25) { sent = READY; sending = false; }
      }
      const size = narrow ? 0.42 : 0.8, phx = narrow ? -0.82 : 1.95, phy = narrow ? 1.25 : 0;
      phone.position.set(phx, phy - (1 - q.phone) * 6, 0); phone.scale.setScalar(size);
      phone.rotation.set(0.06 - py * 0.08 + drag.tilt, 0.30 + px * 0.16 + drag.yaw, 0.03);

      // Scan bar sweeps top-to-bottom across the three trapped words while words stay behind the glass shield.
      const scanT = sending ? clamp((sent - READY) / 0.26, 0, 1) : clamp(sent / 0.42, 0, 1);
      const scanning = scanT > 0.01 && scanT < 0.99;
      scanBar.visible = scanning;
      const scanY = lerp(1.22, -1.42, scanT);
      scanBar.position.y = scanY;
      notes.forEach(({ n, mat, y }) => {
        const hit = scanning ? Math.exp(-(((scanY - y) / 0.34) ** 2)) : 0;
        mat.emissiveIntensity = hit * 0.32;
        n.position.z = 0.19 + hit * 0.07; // bounces gently against the shield (z = 0.295) and stays inside
      });

      const go = sent <= READY ? ease(clamp((sent - 0.32) / 0.26, 0, 1)) * 0.445 : lerp(0.445, 1, ease(clamp((sent - READY) / 0.34, 0, 1)));
      const doorX = narrow ? POSES[PRIVACY].mx : POSES[PRIVACY].x, doorY = narrow ? POSES[PRIVACY].my : POSES[PRIVACY].y;
      score.position.set(lerp(phx, doorX, go), lerp(phy, doorY, go) - (1 - q.phone) * 6 + Math.sin(clamp((go - 0.445) / 0.555, 0, 1) * Math.PI) * 0.36 * size, 0.62 - Math.max(0, go - 0.445) * 1.0);
      score.rotation.set(0, 0.2 - go * 0.26, Math.sin(clamp((go - 0.445) / 0.555, 0, 1) * Math.PI) * -0.14);
      score.scale.setScalar(Math.max(0.001, size * 0.63 * smoothstep(sent, 0.22, 0.36) * (1 - smoothstep(go, 0.82, 1) * 0.92)));
      const gulp = smoothstep(go, 0.62, 0.86) * (1 - smoothstep(sent, 0.98, 1.15)) * 0.2;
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
