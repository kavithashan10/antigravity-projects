import * as THREE from 'three';
import { COLORS, SENSING_MODES } from '../constants.js';
import { buildDetailedSensorNode } from '../deviceBuilder.js';
import { addArchEdges } from '../materials.js';

export function createSensingChapter(mats, { onModeChange }) {
  const group = new THREE.Group();

  // Workbench architectural slab
  const bench = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.24, 3.2), mats.archGround);
  bench.position.y = -1.0;
  bench.receiveShadow = true;
  addArchEdges(bench, mats.edgeMat);
  group.add(bench);

  // 1. TILT DEMO: Beam segment tilting up to 2.3 deg (visually amplified slightly + arc guide)
  const tiltGroup = new THREE.Group();
  const beamPivot = new THREE.Group();
  beamPivot.position.y = -0.35;
  const tiltBeam = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.34, 0.9), mats.archWall);
  tiltBeam.castShadow = true;
  addArchEdges(tiltBeam, mats.edgeMat);
  beamPivot.add(tiltBeam);

  const tiltNode = buildDetailedSensorNode(mats, { withProbes: false });
  tiltNode.group.scale.setScalar(0.55);
  tiltNode.group.position.set(0, 0.32, 0);
  beamPivot.add(tiltNode.group);

  // Weight block representing 10 kg test load
  const loadBlock = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.44, 0.58), mats.amberBandMat);
  loadBlock.position.set(1.15, 0.39, 0);
  loadBlock.castShadow = true;
  addArchEdges(loadBlock, mats.edgeMat);
  beamPivot.add(loadBlock);

  // Protractor reference arc
  const arcPts = [];
  for (let i = 0; i <= 24; i++) {
    const a = (-0.25 + (i / 24) * 0.5);
    arcPts.push(new THREE.Vector3(Math.sin(a) * 2.1, Math.cos(a) * 2.1 - 1.2, -0.55));
  }
  const arcLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(arcPts),
    new THREE.LineBasicMaterial({ color: COLORS.amberHex, transparent: true, opacity: 0.55 })
  );
  tiltGroup.add(arcLine);
  tiltGroup.add(beamPivot);
  group.add(tiltGroup);

  // 2. VIBRATION DEMO: Slab + 24 animated waveform bars
  const vibGroup = new THREE.Group();
  const vibSlab = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.28, 1.4), mats.archWall);
  vibSlab.position.y = -0.35;
  addArchEdges(vibSlab, mats.edgeMat);
  vibGroup.add(vibSlab);

  const vibNode = buildDetailedSensorNode(mats, { withProbes: false });
  vibNode.group.scale.setScalar(0.55);
  vibNode.group.position.set(-0.9, -0.05, 0);
  vibGroup.add(vibNode.group);

  const bars = [];
  const barGeo = new THREE.BoxGeometry(0.08, 1, 0.14);
  for (let i = 0; i < 20; i++) {
    const barMat = new THREE.MeshStandardMaterial({
      color: COLORS.amberHex,
      emissive: COLORS.amberHex,
      emissiveIntensity: 0.45,
      roughness: 0.4,
    });
    const bar = new THREE.Mesh(barGeo, barMat);
    bar.position.set(-0.2 + i * 0.11, -0.1, 0);
    vibGroup.add(bar);
    bars.push(bar);
  }
  group.add(vibGroup);

  // 3. MOISTURE DEMO: Concrete roof block + wet spreading patch + falling droplets
  const moistGroup = new THREE.Group();
  const moistBlock = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.5, 1.8), mats.archWall);
  moistBlock.position.y = -0.45;
  addArchEdges(moistBlock, mats.edgeMat);
  moistGroup.add(moistBlock);

  const wetMat = new THREE.MeshStandardMaterial({
    color: 0x3b657d,
    roughness: 0.2,
    transparent: true,
    opacity: 0.65,
  });
  const wetPatch = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.03, 28), wetMat);
  wetPatch.position.set(0.2, -0.19, 0.1);
  moistGroup.add(wetPatch);

  const moistNode = buildDetailedSensorNode(mats, { withProbes: true });
  moistNode.group.scale.setScalar(0.58);
  moistNode.group.position.set(-0.55, -0.04, -0.2);
  moistNode.setLedColor(COLORS.redHex, 2.8);
  moistGroup.add(moistNode.group);

  const droplets = [];
  const dropGeo = new THREE.SphereGeometry(0.045, 8, 8);
  const dropMat = new THREE.MeshStandardMaterial({ color: COLORS.water, roughness: 0.15 });
  for (let i = 0; i < 16; i++) {
    const d = new THREE.Mesh(dropGeo, dropMat);
    d.position.set(-0.2 + (i % 4) * 0.35, 0.4 + Math.floor(i / 4) * 0.35, -0.2 + (i % 3) * 0.28);
    moistGroup.add(d);
    droplets.push({ mesh: d, speed: 1.4 + (i % 5) * 0.22, x: d.position.x, z: d.position.z });
  }
  group.add(moistGroup);

  // 4. STRAIN DEMO: Segmented beam flexing with vertex-color stress gradient
  const strainGroup = new THREE.Group();
  const sGeo = new THREE.BoxGeometry(3.6, 0.36, 0.85, 24, 2, 2);
  const posAttr = sGeo.attributes.position;
  const baseY = new Float32Array(posAttr.count);
  const colorsAttr = new Float32Array(posAttr.count * 3);
  for (let i = 0; i < posAttr.count; i++) {
    baseY[i] = posAttr.getY(i);
    colorsAttr[i * 3] = 0.95;
    colorsAttr[i * 3 + 1] = 0.92;
    colorsAttr[i * 3 + 2] = 0.86;
  }
  sGeo.setAttribute('color', new THREE.BufferAttribute(colorsAttr, 3));
  const strainBeamMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.05,
  });
  const strainBeam = new THREE.Mesh(sGeo, strainBeamMat);
  strainBeam.position.y = -0.35;
  strainGroup.add(strainBeam);

  const strainNode = buildDetailedSensorNode(mats, { withProbes: false });
  strainNode.group.scale.setScalar(0.54);
  strainNode.group.position.set(0, -0.02, 0);
  strainNode.setLedColor(COLORS.statusAmberHex, 2.6);
  strainGroup.add(strainNode.group);
  group.add(strainGroup);

  // 5. CRACK WIDTH DEMO: Two concrete halves separating + bridge gauge
  const crackGroup = new THREE.Group();
  const wallLeft = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.3, 0.45), mats.archWall);
  wallLeft.position.set(-0.74, -0.22, 0);
  addArchEdges(wallLeft, mats.edgeMat);
  crackGroup.add(wallLeft);

  const wallRight = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.3, 0.45), mats.archWall);
  wallRight.position.set(0.74, -0.22, 0);
  addArchEdges(wallRight, mats.edgeMat);
  crackGroup.add(wallRight);

  const crackVoid = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 1.26, 0.42),
    new THREE.MeshBasicMaterial({ color: 0x221d1a })
  );
  crackVoid.position.set(0, -0.22, 0);
  crackGroup.add(crackVoid);

  const crackBridge = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.85, 10), mats.copperMat);
  crackBridge.rotation.z = Math.PI / 2;
  crackBridge.position.set(0, 0.12, 0.27);
  crackGroup.add(crackBridge);

  const crackNode = buildDetailedSensorNode(mats, { withProbes: false });
  crackNode.group.scale.setScalar(0.52);
  crackNode.group.position.set(-0.72, 0.12, 0.35);
  crackNode.group.rotation.x = Math.PI / 2;
  crackNode.setLedColor(COLORS.statusAmberHex, 2.6);
  crackGroup.add(crackNode.group);
  group.add(crackGroup);

  const subGroups = {
    tilt: tiltGroup,
    vibration: vibGroup,
    moisture: moistGroup,
    strain: strainGroup,
    crack: crackGroup,
  };

  let activeModeIndex = 0;
  let autoTimer = 0;
  let autoCycle = true;
  let elapsed = 0;

  function setMode(modeId, userInitiated = false) {
    const idx = SENSING_MODES.findIndex((m) => m.id === modeId);
    if (idx === -1) return;
    activeModeIndex = idx;
    if (userInitiated) autoCycle = false;
    for (const [k, g] of Object.entries(subGroups)) {
      g.visible = k === modeId;
    }
    onModeChange?.(SENSING_MODES[idx]);
  }

  setMode('tilt', false);

  const cGreen = new THREE.Color(COLORS.archWall);
  const cAmber = new THREE.Color(COLORS.statusAmberHex);
  const cRed = new THREE.Color(COLORS.redHex);
  const tmpColor = new THREE.Color();

  function update(dt, calm) {
    elapsed += dt;
    if (autoCycle && !calm) {
      autoTimer += dt;
      if (autoTimer > 5.0) {
        autoTimer = 0;
        const nextIdx = (activeModeIndex + 1) % SENSING_MODES.length;
        setMode(SENSING_MODES[nextIdx].id, false);
      }
    }

    const mode = SENSING_MODES[activeModeIndex].id;

    if (mode === 'tilt') {
      const wave = calm ? 1 : (Math.sin(elapsed * 1.4) * 0.5 + 0.5);
      // Visually clear 7 deg exaggeration representing the 2.3 deg trigger
      beamPivot.rotation.z = -0.02 - wave * 0.11;
      tiltNode.setLedColor(wave > 0.55 ? COLORS.statusAmberHex : COLORS.greenHex, 4.4);
    } else if (mode === 'vibration') {
      const shake = calm ? 0 : Math.sin(elapsed * 26) * 0.018;
      vibSlab.position.y = -0.35 + shake;
      vibNode.group.position.y = -0.05 + shake;
      for (let i = 0; i < bars.length; i++) {
        const h = calm ? 0.5 : 0.25 + Math.abs(Math.sin(elapsed * 8.5 + i * 0.45)) * 0.95;
        bars[i].scale.y = h;
        bars[i].position.y = -0.15 + h * 0.45;
      }
    } else if (mode === 'moisture') {
      const spread = calm ? 1 : (Math.sin(elapsed * 1.1) * 0.5 + 0.5);
      wetPatch.scale.set(0.5 + spread * 0.75, 1, 0.5 + spread * 0.75);
      if (!calm) {
        for (const d of droplets) {
          d.mesh.position.y -= dt * d.speed;
          if (d.mesh.position.y < -0.18) d.mesh.position.y = 1.45;
        }
      }
    } else if (mode === 'strain') {
      const bend = calm ? 0.8 : (Math.sin(elapsed * 1.5) * 0.5 + 0.5);
      const colAttr = sGeo.attributes.color;
      for (let i = 0; i < posAttr.count; i++) {
        const x = posAttr.getX(i);
        const normX = 1 - Math.min(1, Math.abs(x) / 1.8);
        const sag = -bend * 0.22 * normX * normX;
        posAttr.setY(i, baseY[i] + sag);
        const heat = bend * normX;
        if (heat < 0.5) {
          tmpColor.copy(cGreen).lerp(cAmber, heat * 2);
        } else {
          tmpColor.copy(cAmber).lerp(cRed, (heat - 0.5) * 2);
        }
        colAttr.setXYZ(i, tmpColor.r, tmpColor.g, tmpColor.b);
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
      strainNode.group.position.y = -0.02 - bend * 0.22;
    } else if (mode === 'crack') {
      const gap = calm ? 0.14 : 0.03 + (Math.sin(elapsed * 1.2) * 0.5 + 0.5) * 0.16;
      wallLeft.position.x = -0.71 - gap * 0.5;
      wallRight.position.x = 0.71 + gap * 0.5;
      crackVoid.scale.x = Math.max(0.2, gap * 6.5);
    }
  }

  return { group, setMode, update };
}
