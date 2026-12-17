import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { COLORS } from './constants.js';
import { addArchEdges } from './materials.js';

/**
 * Builds the hero/detailed InfraSkin Sensor Node.
 * Returns { group, parts, explodeTargets, setXray, setLedColor }
 */
export function buildDetailedSensorNode(mats, { withProbes = true } = {}) {
  const root = new THREE.Group();

  // Cloned enclosure materials so X-ray translucency only affects this node
  const lidMat = mats.enclosureMat.clone();
  const baseMat = mats.enclosureMat.clone();

  // 1. Base Chassis + mounting ears
  const chassisGroup = new THREE.Group();
  const baseBox = new THREE.Mesh(new RoundedBoxGeometry(1.72, 0.42, 1.32, 4, 0.1), baseMat);
  baseBox.castShadow = true;
  baseBox.receiveShadow = true;
  chassisGroup.add(baseBox);

  // Side mounting flanges
  const earGeo = new RoundedBoxGeometry(0.24, 0.1, 0.72, 2, 0.03);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, baseMat);
    ear.position.set(sx * 0.94, -0.14, 0);
    ear.castShadow = true;
    chassisGroup.add(ear);
    for (const sz of [-0.22, 0.22]) {
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 6), mats.metalMat);
      bolt.position.set(sx * 0.95, -0.07, sz);
      chassisGroup.add(bolt);
    }
  }

  // Amber Accent Band around waist
  const band = new THREE.Mesh(new RoundedBoxGeometry(1.76, 0.09, 1.36, 4, 0.04), mats.amberBandMat);
  band.position.y = 0.18;
  chassisGroup.add(band);
  addArchEdges(chassisGroup, mats.faintEdgeMat, 30);
  root.add(chassisGroup);

  // 2. Rubber Gasket
  const gasketGroup = new THREE.Group();
  const gasket = new THREE.Mesh(new RoundedBoxGeometry(1.66, 0.05, 1.26, 3, 0.03), mats.darkRubberMat);
  gasket.position.y = 0.24;
  gasketGroup.add(gasket);
  root.add(gasketGroup);

  // 3. Internal Power (3.7V Li-ion 18650 cell + holder)
  const powerGroup = new THREE.Group();
  const cellMat = new THREE.MeshStandardMaterial({ color: 0x2e6f95, roughness: 0.35, metalness: 0.2 });
  const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.96, 20), cellMat);
  cell.rotation.z = Math.PI / 2;
  cell.position.set(-0.12, 0.05, 0.32);
  powerGroup.add(cell);
  const cellCap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 14), mats.metalMat);
  cellCap.rotation.z = Math.PI / 2;
  cellCap.position.set(0.38, 0.05, 0.32);
  powerGroup.add(cellCap);
  root.add(powerGroup);

  // 4. Main PCB + Electronic Components
  const pcbGroup = new THREE.Group();
  pcbGroup.position.y = 0.22;

  // Brass standoffs
  const standoffGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.14, 8);
  for (const sx of [-0.6, 0.6]) {
    for (const sz of [-0.42, 0.42]) {
      const s = new THREE.Mesh(standoffGeo, mats.copperMat);
      s.position.set(sx, -0.07, sz);
      pcbGroup.add(s);
    }
  }

  const pcbBoard = new THREE.Mesh(new RoundedBoxGeometry(1.44, 0.045, 1.04, 2, 0.02), mats.pcbMat);
  pcbBoard.castShadow = true;
  pcbGroup.add(pcbBoard);

  // ESP32 Module (clickable part: esp32)
  const espGroup = new THREE.Group();
  espGroup.position.set(-0.34, 0.05, -0.18);
  const espSubstrate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.32), mats.chipMat);
  espGroup.add(espSubstrate);
  const espShield = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.055, 0.28), mats.metalMat);
  espShield.position.set(-0.04, 0.035, 0);
  espGroup.add(espShield);
  const espAnt = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.026, 0.24), mats.copperMat);
  espAnt.position.set(0.16, 0.005, 0);
  espGroup.add(espAnt);
  tagPart(espGroup, 'esp32');
  pcbGroup.add(espGroup);

  // MPU6050 6-axis IMU (clickable part: mpu6050)
  const mpuGroup = new THREE.Group();
  mpuGroup.position.set(0.08, 0.042, 0.02);
  const mpuChip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.16), mats.chipMat);
  mpuGroup.add(mpuChip);
  const mpuDot = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.04, 10), mats.copperMat);
  mpuDot.position.set(-0.04, 0.005, -0.04);
  mpuGroup.add(mpuDot);
  tagPart(mpuGroup, 'mpu6050');
  pcbGroup.add(mpuGroup);

  // LoRa SX1278 Module + Antenna (clickable part: lora)
  const loraGroup = new THREE.Group();
  loraGroup.position.set(0.42, 0.05, -0.22);
  const loraBoard = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.025, 0.34), mats.pcbMat);
  loraGroup.add(loraBoard);
  const loraCan = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.26), mats.metalMat);
  loraCan.position.y = 0.038;
  loraGroup.add(loraCan);
  const smaBase = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 12), mats.copperMat);
  smaBase.position.set(0.28, 0.04, -0.1);
  smaBase.rotation.z = -Math.PI / 2;
  loraGroup.add(smaBase);
  const antMount = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.12, 12), mats.darkRubberMat);
  antMount.position.set(0.44, 0.08, -0.1);
  loraGroup.add(antMount);
  const antMast = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.036, 1.05, 14), mats.darkRubberMat);
  antMast.position.set(0.44, 0.64, -0.1);
  antMast.castShadow = true;
  loraGroup.add(antMast);
  const antTip = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 8), mats.amberBandMat);
  antTip.position.set(0.44, 1.17, -0.1);
  loraGroup.add(antTip);
  tagPart(loraGroup, 'lora');
  pcbGroup.add(loraGroup);

  // Passive SMD caps & headers for realism
  for (let i = 0; i < 6; i++) {
    const smd = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.04), i % 2 === 0 ? mats.copperMat : mats.chipMat);
    smd.position.set(-0.5 + i * 0.18, 0.035, 0.28);
    pcbGroup.add(smd);
  }
  root.add(pcbGroup);

  // 5. Top Lid + Solar Panel + Status LED + Screws
  const lidGroup = new THREE.Group();
  lidGroup.position.y = 0.36;

  const lidBox = new THREE.Mesh(new RoundedBoxGeometry(1.70, 0.22, 1.30, 4, 0.09), lidMat);
  lidBox.castShadow = true;
  lidBox.receiveShadow = true;
  lidGroup.add(lidBox);

  // Solar panel bezel & cell on lid (part: power)
  const solarFrame = new THREE.Group();
  solarFrame.position.set(-0.18, 0.115, 0);
  const bezel = new THREE.Mesh(new RoundedBoxGeometry(1.06, 0.03, 0.92, 2, 0.015), mats.darkRubberMat);
  solarFrame.add(bezel);
  const solarGlass = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.035, 0.84), mats.solarMat);
  solarGlass.position.y = 0.005;
  solarFrame.add(solarGlass);
  tagPart(solarFrame, 'power');
  lidGroup.add(solarFrame);

  // Corner lid screws
  const screwsGroup = new THREE.Group();
  const screwGeo = new THREE.CylinderGeometry(0.034, 0.034, 0.04, 8);
  for (const sx of [-0.71, 0.71]) {
    for (const sz of [-0.51, 0.51]) {
      const sc = new THREE.Mesh(screwGeo, mats.metalMat);
      sc.position.set(sx, 0.11, sz);
      screwsGroup.add(sc);
    }
  }
  lidGroup.add(screwsGroup);

  // Tri-Color Status LED Dome (part: led)
  const ledMat = new THREE.MeshStandardMaterial({
    color: COLORS.greenHex,
    emissive: COLORS.greenHex,
    emissiveIntensity: 4.4,
    roughness: 0.18,
  });
  const ledGroup = new THREE.Group();
  ledGroup.position.set(0.56, 0.12, 0.34);
  const ledRing = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.03, 16), mats.metalMat);
  ledGroup.add(ledRing);
  const ledDome = new THREE.Mesh(new THREE.SphereGeometry(0.062, 16, 12), ledMat);
  ledDome.position.y = 0.015;
  ledGroup.add(ledDome);
  tagPart(ledGroup, 'led');
  lidGroup.add(ledGroup);

  addArchEdges(lidGroup, mats.faintEdgeMat, 32);
  root.add(lidGroup);

  // Also tag battery under 'power'
  tagPart(powerGroup, 'power');

  // 6. External Probes (Cable glands + Moisture + Strain + Crack sensors)
  const moistureGroup = new THREE.Group();
  const strainGroup = new THREE.Group();
  const crackGroup = new THREE.Group();

  if (withProbes) {
    // Cable glands on bottom/front edge
    const glandGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.12, 10);
    for (const gx of [-0.45, 0, 0.45]) {
      const gland = new THREE.Mesh(glandGeo, mats.darkRubberMat);
      gland.rotation.x = Math.PI / 2;
      gland.position.set(gx, -0.05, 0.69);
      chassisGroup.add(gland);
    }

    // Capacitive Moisture Probe (front-left)
    moistureGroup.position.set(-0.45, -0.06, 0.98);
    const mCable = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 8), mats.darkRubberMat);
    mCable.rotation.x = Math.PI / 2;
    mCable.position.set(0, 0, -0.14);
    moistureGroup.add(mCable);
    const mHead = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.06, 0.16, 2, 0.02), mats.darkRubberMat);
    mHead.position.set(0, 0, 0.08);
    moistureGroup.add(mHead);
    const mBlade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.022, 0.54), mats.chipMat);
    mBlade.position.set(0, 0, 0.40);
    moistureGroup.add(mBlade);
    const mTrace = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.026, 0.44), mats.copperMat);
    mTrace.position.set(0, 0, 0.42);
    moistureGroup.add(mTrace);
    tagPart(moistureGroup, 'moisture');
    root.add(moistureGroup);

    // Foil Strain Gauge (front-center)
    strainGroup.position.set(0, -0.06, 0.98);
    const sCable = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.36, 8), mats.darkRubberMat);
    sCable.rotation.x = Math.PI / 2;
    sCable.position.set(0, 0, -0.12);
    strainGroup.add(sCable);
    const sFoil = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.012, 0.48), mats.amberBandMat);
    sFoil.position.set(0, 0, 0.24);
    strainGroup.add(sFoil);
    const sGrid = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.016, 0.26), mats.copperMat);
    sGrid.position.set(0, 0, 0.24);
    strainGroup.add(sGrid);
    tagPart(strainGroup, 'strain');
    root.add(strainGroup);

    // Crack Width Sensor (front-right)
    crackGroup.position.set(0.45, -0.06, 0.98);
    const cCable = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.36, 8), mats.darkRubberMat);
    cCable.rotation.x = Math.PI / 2;
    cCable.position.set(0, 0, -0.12);
    crackGroup.add(cCable);
    const cFootL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.14), mats.metalMat);
    cFootL.position.set(-0.14, 0, 0.22);
    crackGroup.add(cFootL);
    const cFootR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.14), mats.metalMat);
    cFootR.position.set(0.14, 0, 0.22);
    crackGroup.add(cFootR);
    const cSlider = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.38, 10), mats.copperMat);
    cSlider.rotation.z = Math.PI / 2;
    cSlider.position.set(0, 0.01, 0.22);
    crackGroup.add(cSlider);
    const cBody = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.07, 0.12, 2, 0.02), mats.darkRubberMat);
    cBody.position.set(0.02, 0.01, 0.22);
    crackGroup.add(cBody);
    tagPart(crackGroup, 'crack');
    root.add(crackGroup);
  }

  const parts = {
    chassis: chassisGroup,
    gasket: gasketGroup,
    power: powerGroup,
    pcb: pcbGroup,
    lid: lidGroup,
    screws: screwsGroup,
    esp32: espGroup,
    mpu6050: mpuGroup,
    lora: loraGroup,
    solar: solarFrame,
    led: ledGroup,
    moisture: moistureGroup,
    strain: strainGroup,
    crack: crackGroup,
  };

  // Base local positions & exploded offsets for smooth animation
  const explodeOffsets = new Map([
    [chassisGroup, new THREE.Vector3(0, -0.38, 0)],
    [powerGroup, new THREE.Vector3(-0.32, -0.1, 0.18)],
    [gasketGroup, new THREE.Vector3(0, 0.12, 0)],
    [pcbGroup, new THREE.Vector3(0, 0.34, 0)],
    [lidGroup, new THREE.Vector3(0, 0.85, 0)],
    [screwsGroup, new THREE.Vector3(0, 0.36, 0)],
    [moistureGroup, new THREE.Vector3(-0.28, -0.18, 0.4)],
    [strainGroup, new THREE.Vector3(0, -0.18, 0.45)],
    [crackGroup, new THREE.Vector3(0.28, -0.18, 0.4)],
  ]);

  const basePositions = new Map();
  for (const [obj] of explodeOffsets) {
    basePositions.set(obj, obj.position.clone());
  }

  function setExplode(t) {
    for (const [obj, off] of explodeOffsets) {
      const base = basePositions.get(obj);
      obj.position.copy(base).addScaledVector(off, t);
    }
  }

  function setXray(enabled) {
    lidMat.transparent = enabled;
    lidMat.opacity = enabled ? 0.24 : 1.0;
    lidMat.depthWrite = !enabled;
    baseMat.transparent = enabled;
    baseMat.opacity = enabled ? 0.36 : 1.0;
    baseMat.depthWrite = !enabled;
    lidMat.needsUpdate = true;
    baseMat.needsUpdate = true;
  }

  function setLedColor(hex, intensity = 2.6) {
    ledMat.color.setHex(hex);
    ledMat.emissive.setHex(hex);
    ledMat.emissiveIntensity = intensity;
  }

  function setHighlight(partId) {
    const clickableGroups = [espGroup, mpuGroup, loraGroup, solarFrame, powerGroup, ledGroup, moistureGroup, strainGroup, crackGroup];
    for (const g of clickableGroups) {
      const match = g.userData.partId === partId;
      g.traverse((m) => {
        if (!m.isMesh || m === ledDome) return;
        if (!m.userData.origMat) m.userData.origMat = m.material;
        if (match) {
          if (!m.userData.hlMat) {
            m.userData.hlMat = m.userData.origMat.clone();
            m.userData.hlMat.emissive = new THREE.Color(COLORS.amberHex);
            m.userData.hlMat.emissiveIntensity = 0.48;
          }
          m.material = m.userData.hlMat;
        } else {
          m.material = m.userData.origMat;
        }
      });
    }
  }

  return {
    group: root,
    parts,
    setExplode,
    setXray,
    setLedColor,
    setHighlight,
    ledWorldAnchor: () => {
      const v = new THREE.Vector3();
      ledDome.getWorldPosition(v);
      return v;
    },
    antennaTipAnchor: () => {
      const v = new THREE.Vector3();
      antTip.getWorldPosition(v);
      return v;
    },
  };
}

function tagPart(group, partId) {
  group.userData.partId = partId;
  group.traverse((c) => {
    if (c.isMesh) c.userData.partId = partId;
  });
}

/**
 * Builds the slightly larger InfraSkin Gateway box with taller LoRa + 4G antennas.
 */
export function buildGateway(mats) {
  const g = new THREE.Group();

  const body = new THREE.Mesh(new RoundedBoxGeometry(2.05, 0.72, 1.55, 4, 0.1), mats.enclosureMat);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const band = new THREE.Mesh(new RoundedBoxGeometry(2.1, 0.11, 1.6, 4, 0.04), mats.amberBandMat);
  band.position.y = 0.08;
  g.add(band);

  // Solar lid top
  const solar = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.04, 1.15), mats.solarMat);
  solar.position.set(-0.1, 0.37, 0);
  g.add(solar);

  // Tall LoRa antenna + 4G stub antenna
  const ant1 = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.045, 1.95, 14), mats.darkRubberMat);
  ant1.position.set(0.75, 1.15, -0.45);
  ant1.castShadow = true;
  g.add(ant1);
  const ant1Tip = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 8), mats.amberBandMat);
  ant1Tip.position.set(0.75, 2.14, -0.45);
  g.add(ant1Tip);

  const ant2 = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.038, 1.2, 12), mats.darkRubberMat);
  ant2.position.set(0.75, 0.78, 0.35);
  ant2.castShadow = true;
  g.add(ant2);

  // Status LED strip (Power, LoRa, 4G/Cloud)
  const ledColors = [COLORS.greenHex, COLORS.amberHex, COLORS.greenHex];
  const leds = [];
  for (let i = 0; i < 3; i++) {
    const lmat = new THREE.MeshStandardMaterial({
      color: ledColors[i],
      emissive: ledColors[i],
      emissiveIntensity: 4.2,
    });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 8), lmat);
    led.position.set(0.78, 0.37, -0.15 + i * 0.16);
    g.add(led);
    leds.push(led);
  }

  addArchEdges(g, mats.faintEdgeMat, 28);
  return {
    group: g,
    leds,
    antennaTip: ant1Tip,
  };
}

/**
 * Lightweight node for architectural scenes (8+ nodes at 60fps).
 */
export function createMiniNodeFactory(mats) {
  const plateGeo = new THREE.BoxGeometry(0.46, 0.04, 0.34);
  const boxGeo = new RoundedBoxGeometry(0.40, 0.18, 0.28, 2, 0.035);
  const bandGeo = new THREE.BoxGeometry(0.42, 0.04, 0.30);
  const antGeo = new THREE.CylinderGeometry(0.012, 0.016, 0.30, 6);
  const ledGeo = new THREE.SphereGeometry(0.058, 10, 8);

  return function spawnMiniNode(initialStatus = 'green') {
    const group = new THREE.Group();
    const plate = new THREE.Mesh(plateGeo, mats.darkRubberMat);
    plate.position.y = -0.09;
    group.add(plate);

    const box = new THREE.Mesh(boxGeo, mats.enclosureMat);
    box.castShadow = true;
    group.add(box);

    const band = new THREE.Mesh(bandGeo, mats.amberBandMat);
    band.position.y = 0.025;
    group.add(band);

    const ant = new THREE.Mesh(antGeo, mats.darkRubberMat);
    ant.position.set(0.14, 0.22, -0.09);
    group.add(ant);

    const colorHex = initialStatus === 'red' ? COLORS.redHex : initialStatus === 'amber' ? COLORS.statusAmberHex : COLORS.greenHex;
    const ledMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 4.5,
    });
    const led = new THREE.Mesh(ledGeo, ledMat);
    led.position.set(-0.10, 0.10, 0.06);
    group.add(led);

    function setStatus(status, intensity = 4.5) {
      const hex = status === 'red' ? COLORS.redHex : status === 'amber' ? COLORS.statusAmberHex : COLORS.greenHex;
      ledMat.color.setHex(hex);
      ledMat.emissive.setHex(hex);
      ledMat.emissiveIntensity = intensity;
    }

    return { group, led, ledMat, setStatus };
  };
}
