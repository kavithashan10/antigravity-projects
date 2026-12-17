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
  DEVICE_PARTS,
  DISTRICT_SITES,
  SENSING_MODES,
  TEAM_DATA,
} from './constants.js';
import { createSharedMaterials } from './materials.js';
import { createHeroChapter } from './chapters/hero.js';
import { createDeviceChapter } from './chapters/device.js';
import { createSensingChapter } from './chapters/sensing.js';
import { createGatewayChapter } from './chapters/gateway.js';
import { createSchoolChapter } from './chapters/school.js';
import { createTankChapter } from './chapters/tank.js';
import { createBridgeChapter } from './chapters/bridge.js';
import { createDistrictChapter } from './chapters/district.js';
import { createImpactChapter } from './chapters/impact.js';
import { createTeamChapter } from './chapters/team.js';

const $ = (s) => document.querySelector(s);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isMobile = () => innerWidth <= 820;

// 1. Core Three.js Renderer, Scene, Camera & Post-processing
const canvas = $('#stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.88;

const scene = new THREE.Scene();
scene.background = new THREE.Color(COLORS.sceneBg);
const districtFog = new THREE.Fog(COLORS.sceneBg, 28, 72);
scene.fog = null;

const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = envTex;
scene.environmentIntensity = 0.30;

const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 140);
camera.position.set(0.5, 1.45, 4.4);

const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(innerWidth, innerHeight);
labelRenderer.domElement.style.position = 'fixed';
labelRenderer.domElement.style.inset = '0';
labelRenderer.domElement.style.pointerEvents = 'none';
$('#labels-layer').appendChild(labelRenderer.domElement);

// Bloom post-processing tuned with threshold > 1.6 so ONLY high-emissive LEDs & pulses glow
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(innerWidth, innerHeight),
  0.52, // strength
  0.36, // radius
  1.65  // threshold above lit cream surface linear luminance
);
const outputPass = new OutputPass();
composer.addPass(renderPass);
composer.addPass(bloomPass);
composer.addPass(outputPass);

// 2. Architectural Lighting (clear light/mid-tone/shadow sides, no blow-out)
const hemiLight = new THREE.HemisphereLight(0xfff8ee, 0xb8ad99, 0.52);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff5e4, 1.38);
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

const rimLight = new THREE.DirectionalLight(0xf0d8b2, 0.25);
rimLight.position.set(-11, 7, -10);
scene.add(rimLight);

// 3. OrbitControls + Camera Tweening
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.maxPolarAngle = Math.PI * 0.485;
controls.minDistance = 2.0;
controls.maxDistance = 34;

let tween = null;
controls.addEventListener('start', () => {
  // User drag/zoom immediately takes over from tween
  tween = null;
});

function computeCameraFrame(camCfg) {
  const center = new THREE.Vector3(...camCfg.center);
  const mobile = isMobile();
  const offset = new THREE.Vector3(...(mobile ? camCfg.mobileOffset : camCfg.offset));
  const dist = offset.length();
  const forward = offset.clone().negate().normalize();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(forward, worldUp).normalize();
  const camUp = new THREE.Vector3().crossVectors(right, forward).normalize();

  if (mobile) {
    // Shift subject into upper 55% of mobile screen above bottom text panel
    const yShift = -0.14 * dist;
    center.addScaledVector(camUp, yShift);
  } else {
    // Shift subject to ~64.5% X on desktop (centered in open viewport right of 392px left panel)
    const xShift = -0.175 * dist;
    center.addScaledVector(right, xShift);
  }

  return {
    pos: center.clone().add(offset),
    target: center,
  };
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
    duration: 0.65,
  };
}

// 4. DOM References (must be ready before chapter constructors emit initial callbacks)
const panelCard = $('#panel-card');
const elEyebrow = $('#ch-eyebrow');
const elTitle = $('#ch-title');
const elTagline = $('#ch-tagline');
const elBody = $('#ch-body');
const elControls = $('#ch-controls');
const elCounter = $('#chapter-counter');
const elDash = $('#school-dashboard');
const elDashRows = $('#dash-rows');
const elSmsPhone = $('#sms-phone');
const elNavDots = $('#nav-dots');

// 5. Build All 10 Chapters
const mats = createSharedMaterials();

// State references for contextual UI updates
let activeIndex = 0;
let selectedSpec = DEVICE_PARTS.esp32;
let activeSensing = SENSING_MODES[0];
let schoolAlert = { health: 96, badge: 'GREEN', toast: null, sms: null, workflowStep: null };
let tankStatus = { level: 'GREEN', crackMm: '0.1 mm', tiltDeg: '0.0°', message: '2.5 lakh L tank nominal · 5/5 nodes green' };
let bridgeVib = { hz: 1.2, peakG: 0.04, spike: false };
let selectedSite = DISTRICT_SITES[0];

const heroCh = createHeroChapter(mats);
const deviceCh = createDeviceChapter(mats, {
  onSelectPart: (spec) => {
    selectedSpec = spec;
    if (CHAPTERS[activeIndex].id === 'device') renderSpecCard();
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
});
const tankCh = createTankChapter(mats, {
  onStatusChange: (st) => {
    tankStatus = st;
    if (CHAPTERS[activeIndex].id === 'tank') renderTankControls();
  },
});
const bridgeCh = createBridgeChapter(mats, {
  onVibrationUpdate: (v) => {
    bridgeVib = v;
    if (CHAPTERS[activeIndex].id === 'bridge') updateBridgeReadout();
  },
});
const districtCh = createDistrictChapter(mats, {
  onSelectSite: (site) => {
    selectedSite = site;
    if (CHAPTERS[activeIndex].id === 'district') renderDistrictControls();
  },
});
const impactCh = createImpactChapter(mats);
const teamCh = createTeamChapter(mats);

const chapterInstances = [
  heroCh,
  deviceCh,
  sensingCh,
  gatewayCh,
  schoolCh,
  tankCh,
  bridgeCh,
  districtCh,
  impactCh,
  teamCh,
];

for (const ch of chapterInstances) {
  ch.group.visible = false;
  scene.add(ch.group);
}

// 6. Raycasting in Chapter 2 (The Device)
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downXY = null;
canvas.addEventListener('pointerdown', (e) => {
  downXY = [e.clientX, e.clientY];
});
canvas.addEventListener('pointerup', (e) => {
  if (!downXY || CHAPTERS[activeIndex].id !== 'device') return;
  const dist = Math.hypot(e.clientX - downXY[0], e.clientY - downXY[1]);
  if (dist > 6) return; // Ignore orbit drags
  pointer.x = (e.clientX / innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(deviceCh.getInteractiveMeshes(), false);
  if (hits.length > 0 && hits[0].object.userData.partId) {
    deviceCh.selectPart(hits[0].object.userData.partId);
  }
});

// 7. UI Rendering & Chapter Controls

// Build bottom navigation dots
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

// Camera HUD controls
$('#zoom-in').addEventListener('click', () => zoomBy(0.82));
$('#zoom-out').addEventListener('click', () => zoomBy(1.22));
$('#cam-reset').addEventListener('click', () => {
  moveCameraTo(CHAPTERS[activeIndex].cam);
});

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
  deviceCh.setLabelsVisible(ch.id === 'device');
  gatewayCh.setLabelsVisible(ch.id === 'gateway');
  elDash.classList.toggle('visible', ch.id === 'school');
  if (ch.id !== 'school') elSmsPhone.classList.remove('visible');

  // Camera tween
  moveCameraTo(ch.cam, instant);

  // Fade panel content cleanly (cancel any pending fade from rapid clicks)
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

  // Nav state
  elCounter.textContent = `${ch.num} / ${String(CHAPTERS.length).padStart(2, '0')}`;
  dotButtons.forEach((b, i) => b.classList.toggle('active', i === clamped));
  prevBtn.disabled = clamped === 0;
  nextBtn.disabled = clamped === CHAPTERS.length - 1;
}

function renderChapterControls(ch) {
  elControls.innerHTML = '';

  if (ch.id === 'hero') {
    elControls.innerHTML = `
      <div class="btn-row">
        <button type="button" class="btn primary" id="hero-explore">Inspect Sensor Node →</button>
        <button type="button" class="btn" id="hero-school">Jump to School Demo</button>
      </div>
      <div class="stat-grid">
        <div class="stat-box"><div class="stat-val">$1 → $125</div><div class="stat-lbl">Cost of waiting ($1→$5→$25→$125)</div></div>
        <div class="stat-box"><div class="stat-val">3,768</div><div class="stat-lbl">Dilapidated Rajasthan schools</div></div>
      </div>
    `;
    $('#hero-explore').addEventListener('click', () => goToChapter(1));
    $('#hero-school').addEventListener('click', () => goToChapter(4));
  } else if (ch.id === 'device') {
    const st = deviceCh.getState();
    elControls.innerHTML = `
      <div class="btn-row">
        <button type="button" class="btn ${st.exploded ? 'active' : 'primary'}" id="btn-explode">${st.exploded ? 'Assemble' : 'Explode View'}</button>
        <button type="button" class="btn ${st.xray ? 'active' : ''}" id="btn-xray">X-Ray Lid</button>
      </div>
      <div id="spec-slot"></div>
    `;
    $('#btn-explode').addEventListener('click', () => {
      const next = !deviceCh.getState().exploded;
      deviceCh.setExploded(next);
      renderChapterControls(ch);
    });
    $('#btn-xray').addEventListener('click', () => {
      const next = !deviceCh.getState().xray;
      deviceCh.setXray(next);
      renderChapterControls(ch);
    });
    renderSpecCard();
  } else if (ch.id === 'sensing') {
    renderSensingUI();
  } else if (ch.id === 'gateway') {
    elControls.innerHTML = `
      <div class="step-flow">
        <div class="step-cell"><b>1 Deploy</b>Columns &amp; beams</div>
        <div class="step-cell"><b>2 Monitor</b>LoRa packets</div>
        <div class="step-cell"><b>3 Detect</b>vs baseline</div>
        <div class="step-cell"><b>4 Alert</b>Local SMS</div>
      </div>
      <div class="stat-grid">
        <div class="stat-box"><div class="stat-val">0% Loss</div><div class="stat-lbl">LoRa verified at 100 m</div></div>
        <div class="stat-box"><div class="stat-val">2% Loss</div><div class="stat-lbl">LoRa verified at 250 m</div></div>
      </div>
    `;
  } else if (ch.id === 'school') {
    renderSchoolControls();
  } else if (ch.id === 'tank') {
    renderTankControls();
  } else if (ch.id === 'bridge') {
    elControls.innerHTML = `
      <div class="btn-row">
        <button type="button" class="btn primary" id="btn-truck">Cross Heavy Truck</button>
      </div>
      <div class="stat-grid">
        <div class="stat-box"><div class="stat-val" id="br-hz">${bridgeVib.hz} Hz</div><div class="stat-lbl">Deck vibration</div></div>
        <div class="stat-box"><div class="stat-val" id="br-g">${bridgeVib.peakG} g</div><div class="stat-lbl">Peak acceleration (±16g IMU)</div></div>
      </div>
    `;
    $('#btn-truck').addEventListener('click', () => bridgeCh.sendTruck());
  } else if (ch.id === 'district') {
    renderDistrictControls();
  } else if (ch.id === 'impact') {
    elControls.innerHTML = `
      <div class="stat-grid" id="impact-counters">
        <div class="stat-box"><div class="stat-val big" data-target="16800">0</div><div class="stat-lbl">Students protected (100-school pilot)</div></div>
        <div class="stat-box"><div class="stat-val big">7–9%</div><div class="stat-lbl">₹80k / 5 yr vs ₹9–11L major repair</div></div>
        <div class="stat-box"><div class="stat-val big">$1 → $125</div><div class="stat-lbl">Early fix vs catastrophic failure</div></div>
        <div class="stat-box"><div class="stat-val big" data-target="1471473">0</div><div class="stat-lbl">Schools across India</div></div>
      </div>
      <div class="spec-card" style="margin-top:10px">
        <div class="spec-name">Unit Economics (8 Nodes + 1 Gateway)</div>
        <div class="spec-role">BOM cost: ~₹23,000 · Customer price: ₹40,000 + ₹8,000/yr</div>
        <div class="spec-meta">5-year total ₹80,000 vs ₹9–11 lakh structural rehabilitation</div>
      </div>
    `;
    animateCounters();
  } else if (ch.id === 'team') {
    elControls.innerHTML = `
      <div class="team-list">
        ${TEAM_DATA.members.map((m) => `<div class="team-card"><b>${m.name}</b><span>${m.role}</span></div>`).join('')}
      </div>
      <div class="toast-msg" style="margin-bottom:8px">Mentor: <b>${TEAM_DATA.mentor}</b></div>
      <div class="roadmap">
        ${TEAM_DATA.roadmap.map((r) => `<div class="road-item"><b>${r.phase} · ${r.title}:</b> ${r.detail}</div>`).join('')}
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
        <div class="stat-box"><div class="stat-val" style="font-size:12px;color:var(--amber)">${activeSensing.status}</div><div class="stat-lbl">Real-time signature</div></div>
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
      const stroke = r.status === 'red' ? '#D9473F' : r.status === 'amber' ? '#E3A23B' : '#3FA66B';
      return `
        <div class="dash-row">
          <span class="dash-dot ${r.status}"></span>
          <span class="dash-name">${r.id} · ${r.label}</span>
          <svg width="62" height="16" viewBox="0 0 62 16" aria-hidden="true">
            <polyline fill="none" stroke="${stroke}" stroke-width="1.6" points="${pts}"/>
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

function updateBridgeReadout() {
  const hzEl = $('#br-hz');
  const gEl = $('#br-g');
  if (hzEl) hzEl.textContent = `${bridgeVib.hz} Hz`;
  if (gEl) gEl.textContent = `${bridgeVib.peakG} g`;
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
      const target = Number(n.dataset.target);
      n.textContent = Math.round(target * ease).toLocaleString('en-IN');
    }
    if (t < 1 && CHAPTERS[activeIndex].id === 'impact') requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

// 7. Keyboard Arrows & Wheel Stepping (without fighting OrbitControls pinch/ctrl zoom)
window.addEventListener('keydown', (e) => {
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
    // Allow Ctrl+Wheel / trackpad pinch zoom inside OrbitControls
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;

    // Allow scrolling inside overflowed side panels / risk lists before stepping chapters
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

// 8. Resize Handler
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

// 9. Start Chapter 01 & Main Animation Loop
goToChapter(0, true);

let prevTime = performance.now();
let firstFrame = true;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.max(0, Math.min(0.05, (now - prevTime) / 1000));
  prevTime = now;

  // Update eased camera tween if active
  if (tween) {
    tween.progress = Math.min(1, tween.progress + dt / tween.duration);
    const t = tween.progress;
    // Quintic ease-in-out
    const e = t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;
    camera.position.lerpVectors(tween.fromPos, tween.toPos, e);
    controls.target.lerpVectors(tween.fromTarget, tween.toTarget, e);
    if (tween.progress >= 1) tween = null;
  }

  controls.update();

  // Only tick the currently visible active chapter for steady 60fps
  chapterInstances[activeIndex].update(dt, calm);

  composer.render();
  labelRenderer.render(scene, camera);

  if (firstFrame) {
    firstFrame = false;
    $('#loader').classList.add('done');
  }
}

requestAnimationFrame(animate);
