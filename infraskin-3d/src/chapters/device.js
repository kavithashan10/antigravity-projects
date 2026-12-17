import * as THREE from 'three';
import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { COLORS, DEVICE_FINISHES, DEVICE_PARTS } from '../constants.js';
import { buildDetailedSensorNode } from '../deviceBuilder.js';

export function createDeviceChapter(mats, { onSelectPart, onFinishChange }) {
  const group = new THREE.Group();

  // Studio Launch Stage: reflective dark slate floor + precision anodized pedestal
  const stageFloor = new THREE.Mesh(
    new THREE.CircleGeometry(5.2, 64),
    new THREE.MeshPhysicalMaterial({
      color: 0x101521,
      // Satin, not mirror: a glossy floor reflected the key light into a bloom hotspot
      roughness: 0.46,
      metalness: 0.3,
      clearcoat: 0.18,
      clearcoatRoughness: 0.5,
    })
  );
  stageFloor.rotation.x = -Math.PI / 2;
  stageFloor.position.y = -0.92;
  stageFloor.receiveShadow = true;
  group.add(stageFloor);

  const pedestal = new THREE.Group();
  const baseDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(1.72, 1.86, 0.14, 64),
    new THREE.MeshPhysicalMaterial({ color: 0x19202e, roughness: 0.32, metalness: 0.65 })
  );
  baseDisc.position.y = -0.84;
  baseDisc.receiveShadow = true;
  pedestal.add(baseDisc);

  const ringTrimMat = new THREE.MeshStandardMaterial({
    color: COLORS.cyanHex,
    emissive: COLORS.cyanHex,
    emissiveIntensity: 1.35,
  });
  const ringTrim = new THREE.Mesh(new THREE.TorusGeometry(1.73, 0.018, 12, 72), ringTrimMat);
  ringTrim.rotation.x = Math.PI / 2;
  ringTrim.position.y = -0.77;
  pedestal.add(ringTrim);

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.62, 0.38, 36),
    new THREE.MeshPhysicalMaterial({ color: 0x262f42, roughness: 0.35, metalness: 0.72 })
  );
  stem.position.y = -0.58;
  stem.castShadow = true;
  pedestal.add(stem);
  group.add(pedestal);

  // Flagship InfraSkin Bio-Cell Node on pedestal
  const node = buildDetailedSensorNode(mats, { withProbes: true });
  node.group.scale.setScalar(1.22);
  node.group.position.set(0, -0.22, 0);
  node.group.rotation.y = -0.32;
  group.add(node.group);

  // Clean vertical stack leader lines for Exploded View
  const leaderPairs = [
    [node.parts.lid, node.parts.halo],
    [node.parts.halo, node.parts.pcb],
    [node.parts.pcb, node.parts.power],
    [node.parts.power, node.parts.chassis],
    [node.parts.moisture, node.parts.chassis],
    [node.parts.strain, node.parts.chassis],
    [node.parts.crack, node.parts.chassis],
  ];
  const leaderPositions = new Float32Array(leaderPairs.length * 6);
  const leaderGeo = new THREE.BufferGeometry();
  leaderGeo.setAttribute('position', new THREE.BufferAttribute(leaderPositions, 3));
  const leaderMat = new THREE.LineDashedMaterial({
    color: COLORS.cyanHex,
    dashSize: 0.07,
    gapSize: 0.05,
    transparent: true,
    opacity: 0,
  });
  const leaderLines = new THREE.LineSegments(leaderGeo, leaderMat);
  node.group.add(leaderLines);

  // Peripheral CSS2D labels (staggered around outer perimeter so none overlap or touch solar glass)
  const labelConfigs = [
    { id: 'power', parent: node.parts.lid, offset: new THREE.Vector3(-1.35, 0.62, -0.45), short: 'Solar + Li-ion' },
    { id: 'lora', parent: node.parts.lid, offset: new THREE.Vector3(1.18, 0.72, -0.78), short: 'LoRa Dorsal Fin' },
    { id: 'esp32', parent: node.parts.pcb, offset: new THREE.Vector3(-1.42, 0.24, 0.12), short: 'ESP32 MCU' },
    { id: 'mpu6050', parent: node.parts.pcb, offset: new THREE.Vector3(1.42, 0.28, 0.10), short: 'MPU6050 ±16g' },
    { id: 'halo', parent: node.parts.halo, offset: new THREE.Vector3(1.36, 0.12, 0.72), short: '360° Optical Halo' },
    { id: 'moisture', parent: node.parts.moisture, offset: new THREE.Vector3(-0.92, -0.05, 1.85), short: 'Moisture Spike' },
    { id: 'strain', parent: node.parts.strain, offset: new THREE.Vector3(0.0, -0.05, 2.08), short: 'Strain-Strip Pod' },
    { id: 'crack', parent: node.parts.crack, offset: new THREE.Vector3(0.95, -0.05, 1.88), short: 'Crack Caliper + Piezo' },
  ];

  // Radial micro-pointer hairlines from actual part out to label anchor
  const labels = [];
  for (const cfg of labelConfigs) {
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
  let finishId = DEVICE_FINISHES[0].id;
  let selectedId = 'esp32';
  let elapsed = 0;

  function selectPart(partId) {
    if (!DEVICE_PARTS[partId]) return;
    selectedId = partId;
    node.setHighlight(partId);
    for (const l of labels) l.el.classList.toggle('active', l.id === partId);
    onSelectPart?.(DEVICE_PARTS[partId]);
  }

  function setFinish(id) {
    const found = DEVICE_FINISHES.find((f) => f.id === id);
    if (!found) return;
    finishId = found.id;
    node.setFinish(found);
    ringTrimMat.color.setHex(found.haloHex);
    ringTrimMat.emissive.setHex(found.haloHex);
    leaderMat.color.setHex(found.haloHex);
    onFinishChange?.(found);
  }

  function setExploded(flag) {
    exploded = flag;
  }

  function setXray(flag) {
    xray = flag;
    node.setXray(flag);
  }

  function setLabelsVisible(visible) {
    for (const l of labels) l.obj.visible = visible;
  }

  selectPart('esp32');
  setLabelsVisible(false);

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();

  function update(dt, calm) {
    elapsed += dt;
    const target = exploded ? 1 : 0;
    explodeAmount = calm ? target : explodeAmount + (target - explodeAmount) * Math.min(1, dt * 6.5);
    node.setExplode(explodeAmount);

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

    // Gentle studio breathing sway (keeps peripheral labels non-overlapping)
    if (!calm) {
      node.group.rotation.y = -0.32 + Math.sin(elapsed * 0.45) * 0.16;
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
    setFinish,
    setExploded,
    setXray,
    setLabelsVisible,
    getInteractiveMeshes,
    getState: () => ({ exploded, xray, finishId, selectedId }),
    update,
  };
}
