import * as THREE from 'three';
import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { COLORS, DEVICE_PARTS } from '../constants.js';
import { buildDetailedSensorNode } from '../deviceBuilder.js';
import { addArchEdges } from '../materials.js';

export function createDeviceChapter(mats, { onSelectPart }) {
  const group = new THREE.Group();

  // Slim dark-charcoal turntable pedestal (no white blow-out)
  const pedestal = new THREE.Group();
  const slateMat = new THREE.MeshStandardMaterial({ color: 0x3b3733, roughness: 0.62, metalness: 0.18 });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x4e4943, roughness: 0.55, metalness: 0.25 });
  const baseDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(1.85, 1.98, 0.16, 48),
    slateMat
  );
  baseDisc.position.y = -0.96;
  baseDisc.receiveShadow = true;
  pedestal.add(baseDisc);

  const ringTrim = new THREE.Mesh(
    new THREE.TorusGeometry(1.86, 0.024, 10, 64),
    mats.amberBandMat
  );
  ringTrim.rotation.x = Math.PI / 2;
  ringTrim.position.y = -0.88;
  pedestal.add(ringTrim);

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.58, 0.42, 24),
    stemMat
  );
  stem.position.y = -0.68;
  stem.castShadow = true;
  pedestal.add(stem);
  addArchEdges(pedestal, mats.faintEdgeMat, 30);
  group.add(pedestal);

  // Detailed InfraSkin Sensor Node on turntable
  const node = buildDetailedSensorNode(mats, { withProbes: true });
  node.group.scale.setScalar(1.26);
  node.group.position.y = -0.05;
  group.add(node.group);

  // Leader lines connecting exploded layers back to chassis center
  const leaderPairs = [
    [node.parts.lid, node.parts.pcb],
    [node.parts.pcb, node.parts.chassis],
    [node.parts.power, node.parts.chassis],
    [node.parts.moisture, node.parts.chassis],
    [node.parts.strain, node.parts.chassis],
    [node.parts.crack, node.parts.chassis],
  ];
  const leaderPositions = new Float32Array(leaderPairs.length * 6);
  const leaderGeo = new THREE.BufferGeometry();
  leaderGeo.setAttribute('position', new THREE.BufferAttribute(leaderPositions, 3));
  const leaderMat = new THREE.LineDashedMaterial({
    color: COLORS.amberHex,
    dashSize: 0.08,
    gapSize: 0.05,
    transparent: true,
    opacity: 0,
  });
  const leaderLines = new THREE.LineSegments(leaderGeo, leaderMat);
  node.group.add(leaderLines);

  // CSS2D clickable labels anchored to specific parts
  const labelAnchors = [
    { id: 'esp32', parent: node.parts.esp32, offset: new THREE.Vector3(-0.1, 0.16, -0.05), short: 'ESP32 MCU' },
    { id: 'mpu6050', parent: node.parts.mpu6050, offset: new THREE.Vector3(0, 0.16, 0.08), short: 'MPU6050 IMU' },
    { id: 'lora', parent: node.parts.lora, offset: new THREE.Vector3(0.45, 0.95, -0.1), short: 'LoRa SX1278' },
    { id: 'power', parent: node.parts.solar, offset: new THREE.Vector3(-0.25, 0.2, 0), short: '3.7V Li-ion + Solar' },
    { id: 'led', parent: node.parts.led, offset: new THREE.Vector3(0.1, 0.18, 0.08), short: 'Status LED' },
    { id: 'moisture', parent: node.parts.moisture, offset: new THREE.Vector3(0, 0.14, 0.42), short: 'Moisture Probe' },
    { id: 'strain', parent: node.parts.strain, offset: new THREE.Vector3(0, 0.14, 0.28), short: 'Strain Gauge' },
    { id: 'crack', parent: node.parts.crack, offset: new THREE.Vector3(0.05, 0.14, 0.26), short: 'Crack Sensor' },
  ];

  const labels = [];
  for (const cfg of labelAnchors) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip-label';
    btn.textContent = cfg.short;
    btn.dataset.part = cfg.id;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      selectPart(cfg.id);
    });
    const cssObj = new CSS2DObject(btn);
    cssObj.position.copy(cfg.offset);
    cfg.parent.add(cssObj);
    labels.push({ id: cfg.id, el: btn, obj: cssObj });
  }

  let exploded = false;
  let explodeAmount = 0;
  let xray = false;
  let selectedId = 'esp32';

  function selectPart(partId) {
    if (!DEVICE_PARTS[partId]) return;
    selectedId = partId;
    node.setHighlight(partId);
    for (const l of labels) {
      l.el.classList.toggle('active', l.id === partId);
    }
    onSelectPart?.(DEVICE_PARTS[partId]);
  }

  function setExploded(flag) {
    exploded = flag;
  }

  function setXray(flag) {
    xray = flag;
    node.setXray(flag);
  }

  function setLabelsVisible(visible) {
    for (const l of labels) {
      l.obj.visible = visible;
    }
  }

  // Initialize default selection
  selectPart('esp32');
  setLabelsVisible(false);

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();

  function update(dt, calm) {
    const target = exploded ? 1 : 0;
    if (calm) {
      explodeAmount = target;
    } else {
      explodeAmount += (target - explodeAmount) * Math.min(1, dt * 6.5);
    }
    node.setExplode(explodeAmount);

    // Update dashed leader lines when exploded
    leaderMat.opacity = Math.max(0, (explodeAmount - 0.05) * 0.85);
    if (leaderMat.opacity > 0.02) {
      const attr = leaderGeo.attributes.position;
      for (let i = 0; i < leaderPairs.length; i++) {
        const [a, b] = leaderPairs[i];
        vA.copy(a.position);
        vB.copy(b.position);
        attr.setXYZ(i * 2, vA.x, vA.y, vA.z);
        attr.setXYZ(i * 2 + 1, vB.x, vB.y, vB.z);
      }
      attr.needsUpdate = true;
      leaderLines.computeLineDistances();
    }

    if (!calm) {
      node.group.rotation.y += dt * 0.14;
    }
  }

  function getInteractiveMeshes() {
    const list = [];
    node.group.traverse((m) => {
      if (m.isMesh && m.userData.partId) list.push(m);
    });
    return list;
  }

  return {
    group,
    selectPart,
    setExploded,
    setXray,
    setLabelsVisible,
    getInteractiveMeshes,
    getState: () => ({ exploded, xray, selectedId }),
    update,
  };
}
