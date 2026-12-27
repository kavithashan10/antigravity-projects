import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SCENES } from './copy.js';
import { FT } from './profile.js';
import { createUI } from './ui/ui.js';
import { createWorld, shore, toY } from './world.js';

history.scrollRestoration = 'manual';
const canvas = document.getElementById('gl');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const low = innerWidth < 760;
// measured on the drawn shape with a 1 m grid, in cubic metres
const vol = { core: 39.11e6, lake: 2.90e6 };

// ---------- renderer: always the screen's full resolution ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const dpr = () => Math.min(2, Math.max(1, devicePixelRatio || 1));
renderer.setPixelRatio(dpr());
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.3, 2400);

// ---------- backdrop and light ----------
const SKY = {
  day: { top: '#b9d2da', mid: '#e9f0f1', low: '#c9d7d9', sun: '#fff1dc', si: 3.3, hi: 1.15, env: 0.75, ex: 0.98 },
  storm: { top: '#6f8087', mid: '#b4c0c4', low: '#8f9da1', sun: '#dbe6ea', si: 1.35, hi: 1.25, env: 0.65, ex: 0.95 },
  sun: { top: '#c3d6d8', mid: '#f7efdf', low: '#e3d8c4', sun: '#ffe2b0', si: 3.9, hi: 1.1, env: 0.8, ex: 1.0 },
  dark: { top: '#04202a', mid: '#0a3c49', low: '#031720', sun: '#9fd8e0', si: 1.5, hi: 0.7, env: 0.35, ex: 1.05 },
};
for (const k in SKY) for (const c of ['top', 'mid', 'low', 'sun']) SKY[k][c] = new THREE.Color(SKY[k][c]);
const bgU = { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() } };
const dome = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 20), new THREE.ShaderMaterial({
  uniforms: bgU, side: THREE.BackSide, depthWrite: false,
  vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform vec3 a, b, c; varying vec3 d; void main(){ float y = normalize(d).y; vec3 k = y > 0.0 ? mix(b, a, smoothstep(0.0, 0.55, y)) : mix(b, c, smoothstep(0.0, 0.5, -y)); gl_FragColor = vec4(k, 1.0); \n#include <colorspace_fragment>\n }',
}));
dome.renderOrder = 0.9; scene.add(dome);
const envScene = new THREE.Scene();
envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), new THREE.ShaderMaterial({
  side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'varying vec3 d; void main(){ vec3 n = normalize(d); vec3 k = mix(vec3(0.86, 0.92, 0.95), vec3(0.30, 0.50, 0.66), smoothstep(0.0, 0.8, n.y)); k = n.y < 0.0 ? mix(vec3(0.62, 0.64, 0.60), vec3(0.22, 0.22, 0.20), smoothstep(0.0, 0.6, -n.y)) : k; k += vec3(5.0, 4.4, 3.6) * smoothstep(0.965, 0.995, dot(n, normalize(vec3(-0.45, 0.62, -0.64)))); k += vec3(0.5) * smoothstep(0.1, 0.0, abs(n.y - 0.34)) * smoothstep(0.2, 0.9, n.x); gl_FragColor = vec4(k, 1.0); }',
})));
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(envScene, 0.02).texture;
const sun = new THREE.DirectionalLight('#fff', 3); sun.position.set(-95, 120, 110); sun.target.position.set(0, -10, -20); sun.castShadow = true;
sun.shadow.mapSize.set(low ? 1536 : 2560, low ? 1536 : 2560); Object.assign(sun.shadow.camera, { left: -118, right: 118, top: 100, bottom: -100, near: 20, far: 380 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.12;
const hemi = new THREE.HemisphereLight('#dcecf2', '#8c7f6c', 1); scene.add(sun, sun.target, hemi);
const fU = { open: { value: 0 }, k: { value: 0.3 } };
const floor = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.ShaderMaterial({ uniforms: fU, transparent: true, depthWrite: false,
  vertexShader: 'varying vec3 p; void main(){ p = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }',
  fragmentShader: 'uniform float open, k; varying vec3 p; void main(){ float z1 = mix(72.0, 0.0, open); vec2 c = vec2(6.0, (z1 - 72.0) * 0.5 - 3.0), h = vec2(86.0, (z1 + 72.0) * 0.5 - 4.0); vec2 q = abs(p.xz - c) - h; float d = length(max(q, 0.0)); gl_FragColor = vec4(0.02, 0.08, 0.10, k * exp(-d / 13.0)); }' }));
floor.rotation.x = -Math.PI / 2; floor.position.y = -39.1; scene.add(floor);
const mixC = new THREE.Color();
let world = null;
function light(s) {
  const w = { storm: s.storm, dark: s.dark, sun: s.sun * (1 - s.dark) }; w.day = Math.max(0, 1 - w.storm - w.dark - w.sun);
  const blend = (k) => { let v = 0; for (const n in w) v += SKY[n][k] * w[n]; return v; };
  const col = (k, t) => { t.setRGB(0, 0, 0); for (const n in w) t.add(mixC.copy(SKY[n][k]).multiplyScalar(w[n])); };
  col('top', bgU.a.value); col('mid', bgU.b.value); col('low', bgU.c.value); col('sun', sun.color);
  sun.intensity = blend('si'); hemi.intensity = blend('hi'); scene.environmentIntensity = blend('env'); renderer.toneMappingExposure = blend('ex');
}

// ---------- interface ----------
let exploring = false, exOpen = 1, exCut = true, exDig = 1, exDigShown = 1;
const ui = createUI({
  onExplore: () => setExplore(true), onExit: () => setExplore(false),
  onDepth: (ft) => { exDig = ft / 500; stored(); }, onCut: (open) => { exCut = open; },
});
const stored = () => ui.setStored(`${Math.round((vol.core * exDig + vol.lake) / 1e6)} billion litres`);
ui.setLoading(0.15); stored();
const controls = new OrbitControls(camera, canvas);
Object.assign(controls, { enabled: false, enableDamping: true, enablePan: false, minDistance: 80, maxDistance: 290, minPolarAngle: 0.35, maxPolarAngle: 1.4 });
controls.target.set(0, -9, 0); canvas.style.touchAction = 'pan-y';
// ---------- reset: the story goes back to the first scene, the model back to its first view ----------
const btnReset = document.getElementById('btn-reset');
function resetModel() {
  controls.enableDamping = false; controls.update(); controls.enableDamping = true; // drop any spin that is still running
  camera.position.set(62, 62, 186); controls.target.set(0, -15, -18); controls.update();
  const d = document.getElementById('core-depth'), b = document.getElementById('btn-cut');
  d.value = 500; d.dispatchEvent(new Event('input')); if (b.getAttribute('aria-pressed') !== 'true') b.click();
}
function resetLabel() { btnReset.textContent = exploring ? 'Reset model' : 'Start over'; btnReset.hidden = !exploring && scrollY < innerHeight * 0.5; document.body.classList.toggle('has-reset', !btnReset.hidden); }
btnReset.addEventListener('click', () => {
  if (exploring) return resetModel();
  scrollTo({ top: 0, behavior: 'instant' }); first = true; resetLabel(); document.getElementById('btn-explore').focus({ preventScroll: true });
  if (!reduced) canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: 'ease-out' });
});
addEventListener('scroll', resetLabel, { passive: true });
function setExplore(on) {
  exploring = on; ui.setExplore(on); controls.enabled = on; canvas.style.touchAction = on ? 'none' : 'pan-y'; document.documentElement.style.overflow = on ? 'hidden' : '';
  if (on) { resetModel(); exOpen = 0; }
  resetLabel();
  resize();
}
addEventListener('keydown', (e) => { if (e.key === 'Escape' && exploring) setExplore(false); });

// ---------- labels pinned to the model ----------
const X = { r: shore(0) / 10, l: shore(Math.PI) / 10 };
const LABELS = [
  { id: 'bed', f: [168, 200], p: [-18, toY(-3), 0.2], name: 'The lake bed', note: '10 ft down', side: 'right', dy: 0 },
  { id: 'plan', f: [184, 206], p: [10, toY(-155.4), 0.2], name: 'The new core', note: '500 ft below the lake bed', side: 'right' },
  { id: 'edge', f: [284, 302], p: [X.r - 3, 0.1, 0.2], name: 'Left as it is', note: 'the outer 150 ft', side: 'left' },
  { id: 'floor', f: [280, 304], p: [0, toY(-155.4), 0.2], name: 'Core floor', note: '500 ft below the lake bed', side: 'right' },
  { id: 'gravel', f: [346, 398], p: [X.r - 6.5, toY(-12), 0.3], name: 'Gravel trench', note: '100 ft deep', side: 'right' },
  { id: 'sand', f: [336, 398], p: [X.r - 9.2, toY(-9), 0.3], name: 'Sand ring', note: '50 ft wide, left in place', side: 'left' },
  { id: 'table', f: [452, 498], p: [X.r + 14, (s) => toY(s.table), 0.3], name: 'Water table', note: 'rising', side: 'right' },
  { id: 'well', f: [460, 498], p: [-74, toY(-12), 0.3], name: 'Village well', note: 'fills as it rises', side: 'right' },
  { id: 'l1', f: [520, 566], p: [X.r - 4.8, toY(-6), 0.4], name: 'Coarse sand', note: 'stops the silt', side: 'right' },
  { id: 'l2', f: [520, 566], p: [X.r - 4.8, toY(-14), 0.4], name: 'Gravel', note: 'passes the water', side: 'right' },
  { id: 'l3', f: [520, 576], p: [X.r - 4.8, toY(-26), 0.4], name: 'Cobbles', note: 'hold the trench open', side: 'right' },
  { id: 'tb2', f: [572, 598], p: [X.r - 1.5, (s) => toY(s.table), 0.3], name: 'Water table', note: 'where wells draw from', side: 'right' },
  { id: 'six', f: [664, 698], p: [26, (s) => toY(s.water), 0.3], name: '6 feet lost in a year', note: 'the other 500 stay', side: 'right' },
  { id: 'diff', f: [726, 792], p: [13.2, -22.8, -2], name: 'Air lines', note: 'on the core floor', side: 'right' },
];
const v = new THREE.Vector3();
function labels(s) {
  if (exploring || low) return [];
  const out = [];
  for (const L of LABELS) {
    if (s.frame < L.f[0] || s.frame > L.f[1]) continue;
    v.set(L.p[0], typeof L.p[1] === 'function' ? L.p[1](s) : L.p[1], L.p[2]).project(camera);
    const x = (v.x * 0.5 + 0.5) * innerWidth, y = (-v.y * 0.5 + 0.5) * innerHeight;
    if (v.z > 1 || x < 20 || x > innerWidth - (L.side === 'left' ? 180 : 345) || y < 70 || (y < 105 && x > innerWidth - 480) || y > innerHeight - 30) continue;
    out.push({ id: L.id, name: L.name, note: L.note, x, y, side: L.side });
  }
  return out;
}

// ---------- scroll drives Blender's timeline ----------
let tops = [];
// where the subject sits beside the copy, by timeline frame: [frame, right, down]
const SIT = [[0, 0, 0.15], [60, 0, 0.13], [112, 0, 0.10], [205, 0, 0.085], [240, 0.05, 0.10], [285, 0.02, 0.10], [315, 0.11, 0.08], [395, 0.11, 0.08], [418, 0, 0.085], [500, 0, 0.085], [516, 0.07, 0.13], [594, 0.07, 0.05], [618, 0, 0.11], [700, 0, 0.11], [740, 0, 0.085], [800, 0, 0.085], [825, 0, 0.15], [870, 0, 0.14], [900, 0, 0.13]];
function frameView() {
  const w = innerWidth, h = innerHeight;
  if (exploring) return camera.setViewOffset(w, h, 0, h * 0.045, w, h);
  if (w < 760) return camera.setViewOffset(w, h, 0, h * 0.12, w, h);
  let i = 0; while (i < SIT.length - 2 && frame > SIT[i + 1][0]) i++;
  const a = SIT[i], b = SIT[i + 1], k = THREE.MathUtils.smoothstep(frame, a[0], b[0]);
  camera.setViewOffset(w, h, 78 - w * (a[1] + (b[1] - a[1]) * k), -h * (a[2] + (b[2] - a[2]) * k), w, h);
}
let frame = 0;
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(dpr()); renderer.setSize(w, h, false);
  const rail = exploring || w < 760 ? 0 : 156; camera.aspect = w / h; camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(Math.PI / 12) * Math.min(2.6, Math.max(1, 1.74 * h / (w - rail)))));
  frameView();
  camera.updateProjectionMatrix();
  tops = [...document.querySelectorAll('[data-scene]')].map((e) => [e.offsetTop, e.offsetHeight]);
}
addEventListener('resize', resize);
function target() {
  const y = scrollY, n = tops.length; let f = 0;
  for (let i = 0; i < n; i++) { const [t, h] = tops[i], end = i === n - 1 ? h - innerHeight : h; if (y >= t) f = (i + Math.min(1, (y - t) / Math.max(1, end))) * 100; }
  return Math.min(899.9, f);
}

world = await createWorld({ renderer, scene, low });
ui.setLoading(0.7); resize();
{
  const w = world.update(350, 0), hid = []; light(w); camera.position.set(60, 20, 60); camera.lookAt(50, 0, 0);
  scene.traverse((o) => { if (!o.visible && o !== world.root) { hid.push(o); o.visible = true; } });
  renderer.compile(scene, camera); renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); hid.forEach((o) => { o.visible = false; });
  for (const f of [0, 250, 440, 550, 750]) { world.update(f, 0); world.cam.updateWorldMatrix(true, false); world.cam.getWorldPosition(camera.position); world.cam.getWorldQuaternion(camera.quaternion); renderer.render(scene, camera); }
}
let last = performance.now(), t = 0, first = true, warm = 70;
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  const goal = window.__frame ?? target(); frame = reduced || first || window.__frame != null ? goal : frame + (goal - frame) * (1 - Math.exp(-dt * 5.5));
  let s;
  if (exploring) {
    exOpen += ((exCut ? 1 : 0) - exOpen) * (1 - Math.exp(-dt * 3)); exDigShown += (exDig - exDigShown) * (1 - Math.exp(-dt * 4));
    s = world.update(600, t, { dig: exDigShown, open: exOpen, ctrl: { water: 0, feet: 0, dark: 0, storm: 0, sun: 0, flow: exOpen > 0.9 ? 1 : 0, table: -24, rain: 0, bubbles: 0, machines: 0, gravel: 1 } });
    controls.target.z += ((exCut ? -30 : 0) - controls.target.z) * (1 - Math.exp(-dt * 3)); const lim = exOpen > 0.05 ? 0.95 : Infinity; controls.minAzimuthAngle = -lim; controls.maxAzimuthAngle = lim; controls.update();
  } else {
    s = world.update(frame, t); world.cam.updateWorldMatrix(true, false); world.cam.getWorldPosition(camera.position); world.cam.getWorldQuaternion(camera.quaternion);
    frameView(); const si = Math.min(SCENES.length - 1, Math.floor(frame / 100 + 0.03)); ui.setScene(si); document.body.classList.toggle('plate', !!SCENES[si].plate);
    const wf = -s.water / FT; ui.setGauge({ feet: s.feet, waterFeet: s.cutOpen > 0.5 && wf < 505 ? wf : null });
  }
  world.U.uPx.value = innerHeight * renderer.getPixelRatio() / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 0.5;
  fU.open.value = s.cutOpen; fU.k.value = 0.3 + 0.15 * s.dark; light(s); camera.updateMatrixWorld(); ui.setLabels(labels(s)); renderer.render(scene, camera);
  if (first) { first = false; } if (warm > 0 && --warm >= 0) ui.setLoading(0.7 + 0.3 * (1 - warm / 70));
}
requestAnimationFrame(tick);
window.__app = { renderer, world, camera, scene, setExplore };
