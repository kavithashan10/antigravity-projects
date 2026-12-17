import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import {
  CHAPTERS,
  COLORS,
  COMPARISON_ROWS,
  CTA_PILLARS,
  DEVICE_FINISHES,
  DEVICE_PARTS,
  DISTRICT_SITES,
  ROADMAP_PHASES,
  SENSING_MODES,
} from './constants.js';
import { createSharedMaterials } from './materials.js';
import { createHeroChapter } from './chapters/hero.js';
import { createDeviceChapter } from './chapters/device.js';
import { createSensingChapter } from './chapters/sensing.js';
import { createGatewayChapter } from './chapters/gateway.js';
import { createSchoolChapter } from './chapters/school.js';
import { createTankChapter } from './chapters/tank.js';
import { createLifelinesChapter } from './chapters/lifelines.js';
import { createDistrictChapter } from './chapters/district.js';
import { createImpactChapter } from './chapters/impact.js';
import { createVisionChapter } from './chapters/vision.js';

const $ = (s) => document.querySelector(s);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isMobile = () => innerWidth <= 820;

// 1. Renderer, Scene (transparent canvas over CSS sky backdrop or matching sceneBg)
const canvas = $('#stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;

const scene = new THREE.Scene();
scene.background = new THREE.Color(CHAPTERS[0].mood.sceneBg);
const districtFog = new THREE.Fog(0x080d1a, 28, 72);
scene.fog = null;

// Rich atmospheric sky gradient dome directly in WebGL (works cleanly with UnrealBloomPass)
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    uTop: { value: new THREE.Color(CHAPTERS[0].mood.sceneBg) },
    uHorizon: { value: new THREE.Color(CHAPTERS[0].mood.horizonHex) },
  },
  vertexShader: `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 uTop;
    uniform vec3 uHorizon;
    varying vec3 vWorldPos;
    void main() {
      float h = normalize(vWorldPos).y;
      float t = smoothstep(-0.15, 0.65, h);
      gl_FragColor = vec4(mix(uHorizon, uTop, t), 1.0);
    }
  `,
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(85, 24, 16), skyMat);
scene.add(skyDome);

const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = envTex;
scene.environmentIntensity = 0.36;

const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 140);
camera.position.set(0.85, 1.85, 5.9);

const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(innerWidth, innerHeight);
labelRenderer.domElement.style.position = 'fixed';
labelRenderer.domElement.style.inset = '0';
labelRenderer.domElement.style.pointerEvents = 'none';
$('#labels-layer').appendChild(labelRenderer.domElement);

// Selective bloom tuned strictly above surface luminance so only LEDs, pulses & beacons glow
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(innerWidth, innerHeight),
  0.56, // strength
  0.38, // radius
  1.55  // threshold
);
const outputPass = new OutputPass();
composer.addPass(renderPass);
composer.addPass(bloomPass);
composer.addPass(outputPass);

// 2. Dynamic Atmospheric Lighting Rig
const hemiLight = new THREE.HemisphereLight(0x6ba7ff, 0x161b29, 0.65);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffdfb0, 1.45);
sunLight.position.set(13, 19, 10);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 48;
sunLight.shadow.camera.left = -14;
sunLight.shadow.camera.right = 14;
sunLight.shadow.camera.top = 14;
sunLight.shadow.camera.bottom = -14;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

const rimLight = new THREE.DirectionalLight(0x2ce6ff, 0.85);
rimLight.position.set(-11, 7, -10);
scene.add(rimLight);

// Ambient atmospheric star / telemetry dust field
const pCount = 160;
const pPos = new Float32Array(pCount * 3);
for (let i = 0; i < pCount; i++) {
  pPos[i * 3] = (Math.random() - 0.5) * 34;
  pPos[i * 3 + 1] = Math.random() * 14 + 0.4;
  pPos[i * 3 + 2] = (Math.random() - 0.5) * 34;
}
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
const pMat = new THREE.PointsMaterial({
  color: 0x7dd3fc,
  size: 0.08,
  transparent: true,
  opacity: 0.55,
});
const ambientParticles = new THREE.Points(pGeo, pMat);
scene.add(ambientParticles);

// 3. OrbitControls & Framing Math
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.maxPolarAngle = Math.PI * 0.485;
controls.minDistance = 2.0;
controls.maxDistance = 36;

let tween = null;
controls.addEventListener('start', () => {
  tween = null;
});

function computeCameraFrame(camCfg) {
  const center = new THREE.Vector3(...camCfg.center);
  const mobile = isMobile();
  const offset = new THREE.Vector3(...(mobile ? camCfg.mobileOffset : camCfg.offset));
  // Portrait phones have a narrow horizontal field of view: back off so subjects and labels fit
  if (mobile && camera.aspect < 0.75) offset.multiplyScalar(1.4);
  const dist = offset.length();
  const forward = offset.clone().negate().normalize();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(forward, worldUp).normalize();
  const camUp = new THREE.Vector3().crossVectors(right, forward).normalize();

  if (mobile) {
    center.addScaledVector(camUp, -0.14 * dist);
  } else {
    // Shift subject into open viewport right of 418px glass panel
    center.addScaledVector(right, -0.18 * dist);
  }

  return { pos: center.clone().add(offset), target: center };
}

function moveCameraTo(camCfg, instant = false) {
  const { pos: toPos, target: toTarget } = computeCameraFrame(camCfg);
  if (instant || calm) {
    tween = null;
    camera.position.copy(toPos);
    controls.target.copy(toTarget);
    controls.update();
    return;
  }
  tween = {
    fromPos: camera.position.clone(),
    toPos,
    fromTarget: controls.target.clone(),
    toTarget,
    progress: 0,
    duration: 0.68,
  };
}

// 4. DOM References
const elAtmosphere = $('#atmosphere');
const panelCard = $('#panel-card');
const elEyebrow = $('#ch-eyebrow');
const elTitle = $('#ch-title');
const elTagline = $('#ch-tagline');
const elBody = $('#ch-body');
const elControls = $('#ch-controls');
const elCounter = $('#chapter-counter');
const elDash = $('#school-dashboard');
const elDashRows = $('#dash-rows');
const elCmdOverlay = $('#command-overlay');
const elSmsPhone = $('#sms-phone');
const elNavDots = $('#nav-dots');
const elLightbox = $('#render-lightbox');

$('#lb-close').addEventListener('click', () => elLightbox.classList.remove('open'));
elLightbox.addEventListener('click', (e) => {
  if (e.target === elLightbox) elLightbox.classList.remove('open');
});

// 5. Materials & Mood Transition Target
const mats = createSharedMaterials();
const targetSceneBg = new THREE.Color(CHAPTERS[0].mood.sceneBg);
const targetHorizonBg = new THREE.Color(CHAPTERS[0].mood.horizonHex);
const targetHemiSky = new THREE.Color(CHAPTERS[0].mood.hemiSky);
const targetHemiGround = new THREE.Color(CHAPTERS[0].mood.hemiGround);
const targetSunColor = new THREE.Color(CHAPTERS[0].mood.sunColor);
const targetRimColor = new THREE.Color(CHAPTERS[0].mood.rimColor);
const targetGroundColor = new THREE.Color(CHAPTERS[0].mood.groundHex);
let targetHemiInt = CHAPTERS[0].mood.hemiInt;
let targetSunInt = CHAPTERS[0].mood.sunInt;
let targetRimInt = CHAPTERS[0].mood.rimInt;

function applyMood(mood, instant = false) {
  elAtmosphere.style.background = mood.bgCss;
  targetSceneBg.setHex(mood.sceneBg);
  targetHorizonBg.setHex(mood.horizonHex ?? mood.sceneBg);
  targetHemiSky.setHex(mood.hemiSky);
  targetHemiGround.setHex(mood.hemiGround);
  targetSunColor.setHex(mood.sunColor);
  targetRimColor.setHex(mood.rimColor);
  targetGroundColor.setHex(mood.groundHex);
  targetHemiInt = mood.hemiInt;
  targetSunInt = mood.sunInt;
  targetRimInt = mood.rimInt;
  pMat.color.setHex(mood.particles === 'stars' ? 0x93c5fd : 0xfde68a);

  if (instant || calm) {
    scene.background.copy(targetSceneBg);
    skyMat.uniforms.uTop.value.copy(targetSceneBg);
    skyMat.uniforms.uHorizon.value.copy(targetHorizonBg);
    hemiLight.color.copy(targetHemiSky);
    hemiLight.groundColor.copy(targetHemiGround);
    hemiLight.intensity = targetHemiInt;
    sunLight.color.copy(targetSunColor);
    sunLight.intensity = targetSunInt;
    rimLight.color.copy(targetRimColor);
    rimLight.intensity = targetRimInt;
    mats.archGround.color.copy(targetGroundColor);
  }
}

const STORM_MOOD = {
  bgCss: 'radial-gradient(circle at 68% 40%, #1C3552 0%, #09131F 76%)',
  sceneBg: 0x09131f,
  horizonHex: 0x1a3350,
  hemiSky: 0x5da4e8,
  hemiGround: 0x101824,
  hemiInt: 0.56,
  sunColor: 0x9ec5f0,
  sunInt: 1.05,
  rimColor: 0xff4d4f,
  rimInt: 0.65,
  groundHex: 0x142030,
  particles: 'stars',
};

// 6. Chapter Instances
let activeIndex = 0;
let selectedSpec = DEVICE_PARTS.esp32;
let activeSensing = SENSING_MODES[0];
let schoolAlert = { health: 96, badge: 'GREEN', toast: null, sms: null, workflowStep: null };
let tankStatus = { level: 'GREEN', crackMm: '0.1 mm', tiltDeg: '0.0°', message: '2.5 lakh L tank nominal · 5/5 nodes green' };
let lifelineState = { mode: 'bridge', metric1: '1.2 Hz', label1: 'Deck Modal Vibration', metric2: '0.04 g', label2: 'Peak Axle Load (±16g)', btnLabel: 'Cross Heavy Truck' };
let selectedSite = DISTRICT_SITES[0];

const heroCh = createHeroChapter(mats);
const deviceCh = createDeviceChapter(mats, {
  onSelectPart: (spec) => {
    selectedSpec = spec;
    if (CHAPTERS[activeIndex].id === 'device') renderSpecCard();
  },
  onFinishChange: (fin) => {
    if (CHAPTERS[activeIndex].id === 'device') {
      targetRimColor.setHex(fin.rimHex);
    }
  },
});
const sensingCh = createSensingChapter(mats, {
  onModeChange: (mode) => {
    activeSensing = mode;
    if (CHAPTERS[activeIndex].id === 'sensing') renderSensingUI();
  },
});
const gatewayCh = createGatewayChapter(mats);
const schoolCh = createSchoolChapter(mats, {
  onDashboardUpdate: (rows) => renderSchoolDashboard(rows),
  onAlertState: (st) => {
    schoolAlert = st;
    if (CHAPTERS[activeIndex].id === 'school') renderSchoolControls();
    updateSmsPhone(st.sms);
  },
  onStormMood: (storm) => {
    if (CHAPTERS[activeIndex].id === 'school') {
      applyMood(storm ? STORM_MOOD : CHAPTERS[4].mood);
    }
  },
});
const tankCh = createTankChapter(mats, {
  onStatusChange: (st) => {
    tankStatus = st;
    if (CHAPTERS[activeIndex].id === 'tank') renderTankControls();
  },
});
const lifelinesCh = createLifelinesChapter(mats, {
  onAssetUpdate: (st) => {
    lifelineState = st;
    if (CHAPTERS[activeIndex].id === 'lifelines') updateLifelineReadout();
  },
});
const districtCh = createDistrictChapter(mats, {
  onSelectSite: (site) => {
    selectedSite = site;
    if (CHAPTERS[activeIndex].id === 'district') renderDistrictControls();
  },
});
const impactCh = createImpactChapter(mats);
const visionCh = createVisionChapter(mats);

const chapterInstances = [
  heroCh,
  deviceCh,
  sensingCh,
  gatewayCh,
  schoolCh,
  tankCh,
  lifelinesCh,
  districtCh,
  impactCh,
  visionCh,
];

for (const ch of chapterInstances) {
  ch.group.visible = false;
  scene.add(ch.group);
}

// 7. Raycasting in Chapter 02 (The Device)
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downXY = null;
canvas.addEventListener('pointerdown', (e) => { downXY = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', (e) => {
  if (!downXY || CHAPTERS[activeIndex].id !== 'device') return;
  if (Math.hypot(e.clientX - downXY[0], e.clientY - downXY[1]) > 6) return;
  pointer.x = (e.clientX / innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(deviceCh.getInteractiveMeshes(), false);
  if (hits.length > 0 && hits[0].object.userData.partId) {
    deviceCh.selectPart(hits[0].object.userData.partId);
  }
});

// 8. Navigation & Chapter Switching
CHAPTERS.forEach((ch, idx) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'nav-dot';
  b.innerHTML = `<span>${ch.num}</span><span class="dot-label">${ch.short}</span>`;
  b.title = `${ch.num} · ${ch.short}`;
  b.addEventListener('click', () => goToChapter(idx));
  elNavDots.appendChild(b);
});

const dotButtons = [...elNavDots.querySelectorAll('.nav-dot')];
const prevBtn = $('#prev-ch');
const nextBtn = $('#next-ch');
prevBtn.addEventListener('click', () => goToChapter(activeIndex - 1));
nextBtn.addEventListener('click', () => goToChapter(activeIndex + 1));

$('#zoom-in').addEventListener('click', () => zoomBy(0.82));
$('#zoom-out').addEventListener('click', () => zoomBy(1.22));
$('#cam-reset').addEventListener('click', () => moveCameraTo(CHAPTERS[activeIndex].cam));

function zoomBy(factor) {
  tween = null;
  const offset = camera.position.clone().sub(controls.target);
  const newLen = THREE.MathUtils.clamp(offset.length() * factor, controls.minDistance, controls.maxDistance);
  offset.setLength(newLen);
  camera.position.copy(controls.target).add(offset);
  controls.update();
}

let fadeTimer = null;

function goToChapter(index, instant = false) {
  const clamped = THREE.MathUtils.clamp(index, 0, CHAPTERS.length - 1);
  activeIndex = clamped;

  chapterInstances.forEach((inst, idx) => {
    inst.group.visible = idx === clamped;
  });

  const ch = CHAPTERS[clamped];
  scene.fog = ch.id === 'district' ? districtFog : null;
  applyMood(ch.mood, instant);

  deviceCh.setLabelsVisible(ch.id === 'device');
  gatewayCh.setLabelsVisible(ch.id === 'gateway');
  elDash.classList.toggle('visible', ch.id === 'school');
  elCmdOverlay.classList.toggle('visible', ch.id === 'district');
  if (ch.id !== 'school') elSmsPhone.classList.remove('visible');

  moveCameraTo(ch.cam, instant);

  clearTimeout(fadeTimer);
  panelCard.classList.add('fading');
  const applyText = () => {
    elEyebrow.textContent = ch.eyebrow;
    elTitle.textContent = ch.title;
    elTagline.textContent = ch.tagline;
    elBody.textContent = ch.body;
    renderChapterControls(ch);
    panelCard.classList.remove('fading');
  };
  if (instant || calm) applyText();
  else fadeTimer = setTimeout(applyText, 90);

  elCounter.textContent = `${ch.num} / ${String(CHAPTERS.length).padStart(2, '0')}`;
  dotButtons.forEach((b, i) => b.classList.toggle('active', i === clamped));
  prevBtn.disabled = clamped === 0;
  nextBtn.disabled = clamped === CHAPTERS.length - 1;
}

function renderChapterControls(ch) {
  elControls.innerHTML = '';

  if (ch.id === 'hero') {
    const heroImg = window.__HERO_IMG__ || '';
    elControls.innerHTML = `
      <div class="btn-row">
        <button type="button" class="btn primary" id="hero-explore">Inspect Hardware →</button>
        <button type="button" class="btn" id="hero-school">School Storm Demo</button>
      </div>
      <div class="stat-grid">
        <div class="stat-box"><div class="stat-val amber">$1 → $125</div><div class="stat-lbl">Cost of waiting ($1→$5→$25→$125)</div></div>
        <div class="stat-box"><div class="stat-val">3,768</div><div class="stat-lbl">Dilapidated schools in Rajasthan</div></div>
      </div>
      ${heroImg ? `
        <button type="button" class="render-preview" id="open-render">
          <img src="${heroImg}" alt="Studio hardware render thumbnail">
          <div>
            <b>Studio Hardware Render</b>
            <span>Bio-Cell pebble pod · curved solar glass &amp; 360° halo</span>
          </div>
        </button>
      ` : ''}
    `;
    $('#hero-explore').addEventListener('click', () => goToChapter(1));
    $('#hero-school').addEventListener('click', () => goToChapter(4));
    $('#open-render')?.addEventListener('click', () => elLightbox.classList.add('open'));
  } else if (ch.id === 'device') {
    const st = deviceCh.getState();
    elControls.innerHTML = `
      <div class="swatch-row">
        <span class="swatch-lbl">Finish</span>
        ${DEVICE_FINISHES.map((f) => `
          <button type="button" class="swatch-btn ${st.finishId === f.id ? 'active' : ''}" data-finish="${f.id}">
            <span class="swatch-dot" style="background:${f.swatch}"></span>${f.short}
          </button>
        `).join('')}
      </div>
      <div class="btn-row">
        <button type="button" class="btn ${st.exploded ? 'active' : 'primary'}" id="btn-explode">${st.exploded ? 'Assemble' : 'Explode View'}</button>
        <button type="button" class="btn ${st.xray ? 'active' : ''}" id="btn-xray">X-Ray Lid</button>
      </div>
      <div id="spec-slot"></div>
    `;
    elControls.querySelectorAll('[data-finish]').forEach((b) => {
      b.addEventListener('click', () => {
        deviceCh.setFinish(b.dataset.finish);
        renderChapterControls(ch);
      });
    });
    $('#btn-explode').addEventListener('click', () => {
      deviceCh.setExploded(!deviceCh.getState().exploded);
      renderChapterControls(ch);
    });
    $('#btn-xray').addEventListener('click', () => {
      deviceCh.setXray(!deviceCh.getState().xray);
      renderChapterControls(ch);
    });
    renderSpecCard();
  } else if (ch.id === 'sensing') {
    renderSensingUI();
  } else if (ch.id === 'gateway') {
    elControls.innerHTML = `
      <div class="step-flow">
        <div class="step-cell"><b>1 Deploy</b>Columns &amp; walls</div>
        <div class="step-cell"><b>2 Monitor</b>Every 30 s</div>
        <div class="step-cell"><b>3 Detect</b>vs baseline</div>
        <div class="step-cell"><b>4 Alert</b>Local SMS</div>
      </div>
      <div class="stat-grid">
        <div class="stat-box"><div class="stat-val">0% Loss</div><div class="stat-lbl">LoRa SX1278 @ 100 m</div></div>
        <div class="stat-box"><div class="stat-val">2% Loss</div><div class="stat-lbl">LoRa SX1278 @ 250 m</div></div>
      </div>
    `;
  } else if (ch.id === 'school') {
    renderSchoolControls();
  } else if (ch.id === 'tank') {
    renderTankControls();
  } else if (ch.id === 'lifelines') {
    renderLifelineControls();
  } else if (ch.id === 'district') {
    renderDistrictControls();
  } else if (ch.id === 'impact') {
    elControls.innerHTML = `
      <div class="stat-grid" id="impact-counters">
        <div class="stat-box"><div class="stat-val big" data-target="16800">0</div><div class="stat-lbl">Students protected (100-school pilot)</div></div>
        <div class="stat-box"><div class="stat-val big" data-target="14715">0</div><div class="stat-lbl">1% of 1,471,473 schools in India</div></div>
      </div>
      <table class="cmp-table" aria-label="Structural monitoring comparison">
        <thead><tr><th>Capability</th><th>Manual</th><th>Pro SHM</th><th>InfraSkin</th></tr></thead>
        <tbody>
          ${COMPARISON_ROWS.map((r) => `<tr><td>${r.label}</td><td>${r.manual}</td><td>${r.pro}</td><td class="hi">${r.infra}</td></tr>`).join('')}
        </tbody>
      </table>
      <div class="spec-card">
        <div class="spec-name">₹23,000 BOM · ₹40,000 + ₹8,000/yr · USD 6.7B SHM Market (2034)</div>
        <div class="spec-meta">Streams: Kit sales · Annual SaaS · Compliance reports · CSR Adopt-a-School</div>
      </div>
      <div class="sdg-row">
        <span class="sdg-pill">SDG 9 · Resilient Infra</span>
        <span class="sdg-pill">SDG 11 · Safe Communities</span>
        <span class="sdg-pill">SDG 16 · Accountability</span>
      </div>
    `;
    animateCounters();
  } else if (ch.id === 'vision') {
    elControls.innerHTML = `
      <div class="roadmap">
        ${ROADMAP_PHASES.map((r) => `<div class="road-item"><b>${r.phase} · ${r.title}:</b> ${r.detail}</div>`).join('')}
      </div>
      <div class="cta-list">
        ${CTA_PILLARS.map((c) => `<div class="cta-pill">→ ${c}</div>`).join('')}
      </div>
    `;
  }
}

function renderSpecCard() {
  const slot = $('#spec-slot');
  if (!slot || !selectedSpec) return;
  slot.innerHTML = `
    <div class="spec-card">
      <div class="spec-name">${selectedSpec.name}</div>
      <div class="spec-role">${selectedSpec.role}</div>
      <div class="spec-meta">${selectedSpec.spec}</div>
    </div>
  `;
}

function renderSensingUI() {
  elControls.innerHTML = `
    <div class="btn-row">
      ${SENSING_MODES.map((m) => `<button type="button" class="btn ${m.id === activeSensing.id ? 'active' : ''}" data-mode="${m.id}">${m.label}</button>`).join('')}
    </div>
    <div class="spec-card">
      <div class="stat-grid" style="margin-top:0;margin-bottom:8px">
        <div class="stat-box"><div class="stat-val big">${activeSensing.metric}</div><div class="stat-lbl">${activeSensing.unit}</div></div>
        <div class="stat-box"><div class="stat-val amber" style="font-size:11.5px">${activeSensing.status}</div><div class="stat-lbl">Baseline comparison</div></div>
      </div>
      <div class="spec-role" style="margin:0">${activeSensing.summary}</div>
    </div>
  `;
  elControls.querySelectorAll('[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => sensingCh.setMode(btn.dataset.mode, true));
  });
}

function renderSchoolControls() {
  const st = schoolCh.getState();
  const badgeCls = schoolAlert.badge.toLowerCase();
  elControls.innerHTML = `
    <div class="badge ${badgeCls}"><span class="dot"></span>Health ${schoolAlert.health} · ${schoolAlert.badge}</div>
    <div class="btn-row">
      <button type="button" class="btn amber" id="sc-load">Load Test</button>
      <button type="button" class="btn danger" id="sc-monsoon">Monsoon Seepage</button>
      <button type="button" class="btn" id="sc-reset">Reset</button>
      <button type="button" class="btn ${st.cutaway ? 'active' : ''}" id="sc-cut">${st.cutaway ? 'Cutaway: ON' : 'Cutaway: OFF'}</button>
    </div>
    ${schoolAlert.toast ? `<div class="toast-msg">${schoolAlert.toast}</div>` : ''}
    ${schoolAlert.workflowStep ? `<div class="spec-meta">${schoolAlert.workflowStep}</div>` : ''}
  `;
  $('#sc-load').addEventListener('click', () => schoolCh.triggerLoadTest());
  $('#sc-monsoon').addEventListener('click', () => schoolCh.triggerMonsoonSeepage());
  $('#sc-reset').addEventListener('click', () => schoolCh.reset());
  $('#sc-cut').addEventListener('click', () => {
    schoolCh.setCutaway(!schoolCh.getState().cutaway);
    renderSchoolControls();
  });
}

function renderSchoolDashboard(rows) {
  elDashRows.innerHTML = rows
    .map((r) => {
      const min = Math.min(...r.history);
      const max = Math.max(...r.history);
      const span = Math.max(0.2, max - min);
      const pts = r.history
        .map((v, i) => {
          const x = (i / Math.max(1, r.history.length - 1)) * 60;
          const y = 14 - ((v - min) / span) * 11;
          return `${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(' ');
      const stroke = r.status === 'red' ? '#FF4D4F' : r.status === 'amber' ? '#FFB020' : '#2ED887';
      return `
        <div class="dash-row">
          <span class="dash-dot ${r.status}"></span>
          <span class="dash-name">${r.id} · ${r.label}</span>
          <svg width="62" height="16" viewBox="0 0 62 16" aria-hidden="true">
            <polyline fill="none" stroke="${stroke}" stroke-width="1.8" points="${pts}"/>
          </svg>
          <span class="dash-val">${r.value}${r.unit}</span>
        </div>
      `;
    })
    .join('');
}

function updateSmsPhone(sms) {
  if (!sms) {
    elSmsPhone.classList.remove('visible');
    return;
  }
  $('#sms-en').textContent = sms.en;
  $('#sms-local').innerHTML = `${sms.hi}<br>${sms.ta}`;
  elSmsPhone.classList.add('visible');
}

function renderTankControls() {
  const cls = tankStatus.level.toLowerCase();
  elControls.innerHTML = `
    <div class="badge ${cls}"><span class="dot"></span>${tankStatus.level} · ${tankStatus.message}</div>
    <div class="btn-row">
      <button type="button" class="btn danger" id="tk-fault">Simulate Leg Crack &amp; Tilt</button>
      <button type="button" class="btn" id="tk-reset">Reset</button>
    </div>
    <div class="stat-grid">
      <div class="stat-box"><div class="stat-val">${tankStatus.crackMm}</div><div class="stat-lbl">Leg L2 Crack Width</div></div>
      <div class="stat-box"><div class="stat-val">${tankStatus.tiltDeg}</div><div class="stat-lbl">Column Tilt</div></div>
    </div>
  `;
  $('#tk-fault').addEventListener('click', () => tankCh.triggerLegFault());
  $('#tk-reset').addEventListener('click', () => tankCh.reset());
}

function renderLifelineControls() {
  elControls.innerHTML = `
    <div class="btn-row">
      <button type="button" class="btn ${lifelineState.mode === 'bridge' ? 'active' : ''}" data-asset="bridge">Rural Bridge</button>
      <button type="button" class="btn ${lifelineState.mode === 'hospital' ? 'active' : ''}" data-asset="hospital">Rural Hospital</button>
      <button type="button" class="btn ${lifelineState.mode === 'hall' ? 'active' : ''}" data-asset="hall">Community Hall</button>
    </div>
    <div class="btn-row">
      <button type="button" class="btn primary" id="lf-action">${lifelineState.btnLabel}</button>
    </div>
    <div class="stat-grid">
      <div class="stat-box"><div class="stat-val" id="lf-m1">${lifelineState.metric1}</div><div class="stat-lbl" id="lf-l1">${lifelineState.label1}</div></div>
      <div class="stat-box"><div class="stat-val" id="lf-m2">${lifelineState.metric2}</div><div class="stat-lbl" id="lf-l2">${lifelineState.label2}</div></div>
    </div>
  `;
  elControls.querySelectorAll('[data-asset]').forEach((b) => {
    b.addEventListener('click', () => {
      lifelinesCh.setAsset(b.dataset.asset);
      renderLifelineControls();
    });
  });
  $('#lf-action').addEventListener('click', () => lifelinesCh.triggerAction());
}

function updateLifelineReadout() {
  const m1 = $('#lf-m1');
  const m2 = $('#lf-m2');
  const l1 = $('#lf-l1');
  const l2 = $('#lf-l2');
  const btn = $('#lf-action');
  if (m1) m1.textContent = lifelineState.metric1;
  if (m2) m2.textContent = lifelineState.metric2;
  if (l1) l1.textContent = lifelineState.label1;
  if (l2) l2.textContent = lifelineState.label2;
  if (btn) btn.textContent = lifelineState.btnLabel;
}

function renderDistrictControls() {
  const sorted = [...DISTRICT_SITES].sort((a, b) => a.score - b.score);
  elControls.innerHTML = `
    <div class="risk-list">
      ${sorted
        .map(
          (s) => `
          <button type="button" class="risk-item ${s.id === selectedSite.id ? 'active' : ''}" data-site="${s.id}">
            <div>
              <div class="risk-name">${s.name}</div>
              <div class="risk-issue">${s.type} · ${s.issue}</div>
            </div>
            <span class="risk-score ${s.status}">${s.score}</span>
          </button>
        `
        )
        .join('')}
    </div>
  `;
  elControls.querySelectorAll('[data-site]').forEach((btn) => {
    btn.addEventListener('click', () => districtCh.focusSite(btn.dataset.site));
  });
}

function animateCounters() {
  const nodes = [...document.querySelectorAll('#impact-counters [data-target]')];
  if (calm) {
    nodes.forEach((n) => {
      n.textContent = Number(n.dataset.target).toLocaleString('en-IN');
    });
    return;
  }
  const start = performance.now();
  const dur = 950;
  function tick(now) {
    const t = Math.min(1, (now - start) / dur);
    const ease = 1 - Math.pow(1 - t, 3);
    for (const n of nodes) {
      n.textContent = Math.round(Number(n.dataset.target) * ease).toLocaleString('en-IN');
    }
    if (t < 1 && CHAPTERS[activeIndex].id === 'impact') requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

// 9. Keyboard & Wheel Chapter Navigation
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && elLightbox.classList.contains('open')) {
    elLightbox.classList.remove('open');
    return;
  }
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
    e.preventDefault();
    goToChapter(activeIndex + 1);
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
    e.preventDefault();
    goToChapter(activeIndex - 1);
  }
});

let lastWheelStep = 0;
window.addEventListener(
  'wheel',
  (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    const scrollable = e.target.closest('.panel-card, .risk-list');
    if (scrollable && scrollable.scrollHeight > scrollable.clientHeight) {
      const atTop = scrollable.scrollTop <= 1 && e.deltaY < 0;
      const atBot = scrollable.scrollTop + scrollable.clientHeight >= scrollable.scrollHeight - 1 && e.deltaY > 0;
      if (!atTop && !atBot) return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    const now = performance.now();
    if (now - lastWheelStep < 520 || Math.abs(e.deltaY) < 12) return;
    lastWheelStep = now;
    if (e.deltaY > 0) goToChapter(activeIndex + 1);
    else goToChapter(activeIndex - 1);
  },
  { passive: false, capture: true }
);

// 10. Resize Handler
function onResize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  bloomPass.setSize(innerWidth, innerHeight);
  labelRenderer.setSize(innerWidth, innerHeight);
}
window.addEventListener('resize', onResize);

// 11. Boot Chapter 01 & Main Loop
goToChapter(0, true);

let prevTime = performance.now();
let firstFrame = true;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.max(0, Math.min(0.05, (now - prevTime) / 1000));
  prevTime = now;

  // Smooth atmosphere & lighting morph
  const mSpeed = calm ? 1 : Math.min(1, dt * 3.8);
  scene.background.lerp(targetSceneBg, mSpeed);
  skyMat.uniforms.uTop.value.lerp(targetSceneBg, mSpeed);
  skyMat.uniforms.uHorizon.value.lerp(targetHorizonBg, mSpeed);
  hemiLight.color.lerp(targetHemiSky, mSpeed);
  hemiLight.groundColor.lerp(targetHemiGround, mSpeed);
  hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, targetHemiInt, mSpeed);
  sunLight.color.lerp(targetSunColor, mSpeed);
  sunLight.intensity = THREE.MathUtils.lerp(sunLight.intensity, targetSunInt, mSpeed);
  rimLight.color.lerp(targetRimColor, mSpeed);
  rimLight.intensity = THREE.MathUtils.lerp(rimLight.intensity, targetRimInt, mSpeed);
  mats.archGround.color.lerp(targetGroundColor, mSpeed);

  if (!calm) {
    ambientParticles.rotation.y += dt * 0.025;
  }

  if (tween) {
    tween.progress = Math.min(1, tween.progress + dt / tween.duration);
    const t = tween.progress;
    const e = t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;
    camera.position.lerpVectors(tween.fromPos, tween.toPos, e);
    controls.target.lerpVectors(tween.fromTarget, tween.toTarget, e);
    if (tween.progress >= 1) tween = null;
  }

  controls.update();
  skyDome.position.copy(camera.position);
  chapterInstances[activeIndex].update(dt, calm);

  composer.render();
  labelRenderer.render(scene, camera);

  if (firstFrame) {
    firstFrame = false;
    $('#loader').classList.add('done');
  }
}

requestAnimationFrame(animate);
