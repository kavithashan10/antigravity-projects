import * as THREE from 'three';
import { COLORS, DEVICE_FINISHES } from './constants.js';
import { addArchEdges } from './materials.js';

// Smooth rounded hexagon planform for Bio-Cell shell & PCB
function createRoundedHexShape(radius = 0.96, cornerR = 0.22) {
  const shape = new THREE.Shape();
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    pts.push(new THREE.Vector2(Math.cos(a) * radius, Math.sin(a) * radius));
  }
  for (let i = 0; i < 6; i++) {
    const prev = pts[(i + 5) % 6];
    const curr = pts[i];
    const next = pts[(i + 1) % 6];
    const v1 = prev.clone().sub(curr).normalize().multiplyScalar(cornerR);
    const v2 = next.clone().sub(curr).normalize().multiplyScalar(cornerR);
    const pStart = curr.clone().add(v1);
    const pEnd = curr.clone().add(v2);
    if (i === 0) shape.moveTo(pStart.x, pStart.y);
    else shape.lineTo(pStart.x, pStart.y);
    shape.quadraticCurveTo(curr.x, curr.y, pEnd.x, pEnd.y);
  }
  shape.closePath();
  return shape;
}

// Tapered dorsal RF fin silhouette (replaces stick antennas)
function createRfFinShape(length = 0.44, height = 0.26) {
  const s = new THREE.Shape();
  s.moveTo(-length * 0.5, 0);
  s.quadraticCurveTo(-length * 0.15, height * 0.85, length * 0.28, height);
  s.quadraticCurveTo(length * 0.52, height * 0.88, length * 0.5, 0);
  s.closePath();
  return s;
}

// Smooth Lathe dome profile for pebble shell & curved glass canopy
function createDomeLathe(radius, height, edgeDrop = 0.08, segs = 48) {
  const pts = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = Math.sin(t * Math.PI * 0.5) * radius;
    const y = Math.cos(t * Math.PI * 0.5) * height - edgeDrop * Math.pow(t, 3);
    pts.push(new THREE.Vector2(x, Math.max(0, y)));
  }
  pts.push(new THREE.Vector2(radius, 0));
  return new THREE.LatheGeometry(pts, segs);
}

/**
 * Builds the flagship InfraSkin Bio-Cell Sensor Pod.
 * Smooth pebble-hex silhouette, anodized CNC dock, 360° optical halo ring,
 * curved glass solar canopy, OLED badge, dorsal RF fin, and braided-cable probes.
 */
export function buildDetailedSensorNode(mats, { withProbes = true } = {}) {
  const root = new THREE.Group();

  const defaultFinish = DEVICE_FINISHES[0]; // Graphite + Cyan
  const shellMat = mats.enclosureMat.clone();
  shellMat.color.setHex(defaultFinish.shellHex);
  const dockMat = mats.anodizedMat.clone();
  dockMat.color.setHex(defaultFinish.baseHex);
  const finMat = mats.darkRubberMat.clone();
  finMat.color.setHex(defaultFinish.finHex);

  // 1. Precision CNC Anodized Mounting Dock + Clamp Ears
  const chassisGroup = new THREE.Group();
  const hexShape = createRoundedHexShape(0.95, 0.24);
  const dockGeo = new THREE.ExtrudeGeometry(hexShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.035,
    bevelSegments: 4,
    curveSegments: 24,
  });
  dockGeo.rotateX(Math.PI / 2);
  const dockMesh = new THREE.Mesh(dockGeo, dockMat);
  dockMesh.position.y = 0.04;
  dockMesh.castShadow = true;
  dockMesh.receiveShadow = true;
  chassisGroup.add(dockMesh);

  // Silicone anti-vibration pad beneath dock
  const padGeo = new THREE.CylinderGeometry(0.86, 0.88, 0.035, 48);
  const pad = new THREE.Mesh(padGeo, mats.darkRubberMat);
  pad.position.y = -0.145;
  chassisGroup.add(pad);

  // 3 Anodized Mounting Clamp Tabs at 120° intervals with countersunk screws
  const tabGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.06, 24);
  const screwGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.035, 12);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const rx = Math.cos(a) * 1.03;
    const rz = Math.sin(a) * 1.03;
    const tab = new THREE.Mesh(tabGeo, dockMat);
    tab.position.set(rx, -0.09, rz);
    tab.castShadow = true;
    chassisGroup.add(tab);

    const screw = new THREE.Mesh(screwGeo, mats.metalMat);
    screw.position.set(rx, -0.055, rz);
    chassisGroup.add(screw);
  }
  root.add(chassisGroup);

  // 2. Viton Rubber Shadow-Gap Gasket
  const gasketGroup = new THREE.Group();
  const gasketGeo = new THREE.TorusGeometry(0.90, 0.028, 12, 64);
  gasketGeo.rotateX(Math.PI / 2);
  const gasket = new THREE.Mesh(gasketGeo, mats.darkRubberMat);
  gasket.position.y = 0.095;
  gasketGroup.add(gasket);
  root.add(gasketGroup);

  // 3. Contoured 3.7V Li-ion Pouch Cell inside dock recess
  const powerGroup = new THREE.Group();
  const pouchShape = createRoundedHexShape(0.56, 0.16);
  const pouchGeo = new THREE.ExtrudeGeometry(pouchShape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 3,
    curveSegments: 16,
  });
  pouchGeo.rotateX(Math.PI / 2);
  const pouchMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.34, metalness: 0.55 });
  const pouch = new THREE.Mesh(pouchGeo, pouchMat);
  pouch.position.y = 0.13;
  powerGroup.add(pouch);

  const kaptonTab = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.18), mats.amberBandMat);
  kaptonTab.position.set(0.45, 0.11, 0);
  powerGroup.add(kaptonTab);
  root.add(powerGroup);

  // 4. Custom Rounded-Hex PCB + ESP32 + MPU6050 + SX1278 LoRa
  const pcbGroup = new THREE.Group();
  pcbGroup.position.y = 0.22;

  const pcbShape = createRoundedHexShape(0.80, 0.16);
  const pcbGeo = new THREE.ExtrudeGeometry(pcbShape, {
    depth: 0.038,
    bevelEnabled: false,
    curveSegments: 20,
  });
  pcbGeo.rotateX(Math.PI / 2);
  const pcbBoard = new THREE.Mesh(pcbGeo, mats.pcbMat);
  pcbBoard.castShadow = true;
  pcbGroup.add(pcbBoard);

  // Brass micro-standoffs
  const standoffGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.11, 10);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const s = new THREE.Mesh(standoffGeo, mats.copperMat);
    s.position.set(Math.cos(a) * 0.66, -0.06, Math.sin(a) * 0.66);
    pcbGroup.add(s);
  }

  // ESP32 Dual-Core MCU
  const espGroup = new THREE.Group();
  espGroup.position.set(-0.28, 0.03, -0.10);
  const espSub = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.024, 0.30), mats.chipMat);
  espGroup.add(espSub);
  const espShield = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.052, 0.26), mats.metalMat);
  espShield.position.set(-0.03, 0.03, 0);
  espGroup.add(espShield);
  const espAnt = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.025, 0.22), mats.copperMat);
  espAnt.position.set(0.14, 0.005, 0);
  espGroup.add(espAnt);
  tagPart(espGroup, 'esp32');
  pcbGroup.add(espGroup);

  // MPU6050 6-axis IMU
  const mpuGroup = new THREE.Group();
  mpuGroup.position.set(0.08, 0.028, 0.20);
  const mpuChip = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.032, 0.15), mats.chipMat);
  mpuGroup.add(mpuChip);
  const mpuPin = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.038, 10), mats.copperMat);
  mpuPin.position.set(-0.04, 0.004, -0.04);
  mpuGroup.add(mpuPin);
  tagPart(mpuGroup, 'mpu6050');
  pcbGroup.add(mpuGroup);

  // LoRa SX1278 Module + Coax Pad
  const loraInternalGroup = new THREE.Group();
  loraInternalGroup.position.set(0.30, 0.03, -0.16);
  const loraPcb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.022, 0.30), mats.pcbMat);
  loraInternalGroup.add(loraPcb);
  const loraCan = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.055, 0.23), mats.metalMat);
  loraCan.position.y = 0.034;
  loraInternalGroup.add(loraCan);
  const ufl = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.05, 12), mats.copperMat);
  ufl.position.set(0.11, 0.035, -0.10);
  loraInternalGroup.add(ufl);
  tagPart(loraInternalGroup, 'lora');
  pcbGroup.add(loraInternalGroup);

  for (let i = 0; i < 5; i++) {
    const smd = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.026, 0.035), i % 2 === 0 ? mats.copperMat : mats.chipMat);
    smd.position.set(-0.34 + i * 0.17, 0.025, 0.42);
    pcbGroup.add(smd);
  }
  root.add(pcbGroup);

  // 5. 360° Optical Halo Light-Guide Ring (emissive bloom layer)
  const haloGroup = new THREE.Group();
  const haloMat = new THREE.MeshStandardMaterial({
    color: defaultFinish.haloHex,
    emissive: defaultFinish.haloHex,
    emissiveIntensity: 3.4,
    roughness: 0.18,
  });
  const haloGeo = new THREE.TorusGeometry(0.925, 0.032, 16, 72);
  haloGeo.rotateX(Math.PI / 2);
  const haloRing = new THREE.Mesh(haloGeo, haloMat);
  haloRing.position.y = 0.125;
  tagPart(haloRing, 'halo');
  haloGroup.add(haloRing);
  root.add(haloGroup);

  // 6. Sculpted Pebble Canopy Shell + Flush Solar Wafer + OLED + Optical Glass + Integrated RF Fin
  const lidGroup = new THREE.Group();
  lidGroup.position.y = 0.14;

  // Soft-touch sculpted pebble outer collar (Lathe ring skirt)
  const shellPts = [
    new THREE.Vector2(0.96, 0.0),
    new THREE.Vector2(0.98, 0.08),
    new THREE.Vector2(0.93, 0.19),
    new THREE.Vector2(0.80, 0.27),
    new THREE.Vector2(0.68, 0.28),
    new THREE.Vector2(0.66, 0.22),
  ];
  const shellSkirt = new THREE.Mesh(new THREE.LatheGeometry(shellPts, 64), shellMat);
  shellSkirt.castShadow = true;
  shellSkirt.receiveShadow = true;
  lidGroup.add(shellSkirt);

  // Precision chamfered bezel trim ring around solar window
  const bezelTrim = new THREE.Mesh(new THREE.TorusGeometry(0.67, 0.016, 12, 64), dockMat);
  bezelTrim.rotation.x = Math.PI / 2;
  bezelTrim.position.y = 0.275;
  lidGroup.add(bezelTrim);

  // Radial Monocrystalline Solar Cell Wafer nestled flush
  const solarWafer = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.65, 0.03, 48), mats.solarMat);
  solarWafer.position.y = 0.235;
  tagPart(solarWafer, 'power');
  lidGroup.add(solarWafer);

  // Micro-OLED Status Readout Pill flush at front solar edge
  const oledBadge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.024, 0.15), mats.oledMat);
  oledBadge.position.set(0, 0.255, 0.43);
  oledBadge.rotation.x = 0.12;
  lidGroup.add(oledBadge);

  // Curved Optical Clearcoat Glass Canopy Dome over solar wafer + OLED
  const glassCanopy = new THREE.Mesh(createDomeLathe(0.66, 0.11, 0.02, 48), mats.glassCanopyMat);
  glassCanopy.position.y = 0.235;
  tagPart(glassCanopy, 'power');
  lidGroup.add(glassCanopy);

  // Integrated Sculpted Dorsal RF Fin (replaces stick antenna!)
  const finShape = createRfFinShape(0.46, 0.24);
  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.022,
    bevelSegments: 4,
  });
  finGeo.translate(0, 0, -0.045);
  finGeo.rotateY(Math.PI * 0.28);
  const rfFin = new THREE.Mesh(finGeo, finMat);
  rfFin.position.set(0.56, 0.22, -0.52);
  rfFin.castShadow = true;
  tagPart(rfFin, 'lora');
  lidGroup.add(rfFin);

  // Subtle laser-etched micro-accent strip along fin crest
  const finCrest = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.015, 0.02), haloMat);
  finCrest.rotation.y = Math.PI * 0.28;
  finCrest.position.set(0.56, 0.45, -0.52);
  lidGroup.add(finCrest);

  root.add(lidGroup);

  // Tag battery under 'power'
  tagPart(powerGroup, 'power');

  // 7. Sleek Tethered Accessories with Braided Curves (TubeGeometry)
  const moistureGroup = new THREE.Group();
  const strainGroup = new THREE.Group();
  const crackGroup = new THREE.Group();
  let mRing = null;

  if (withProbes) {
    // 3 Machined Anodized Cable Ports along front perimeter
    const portGeo = new THREE.CylinderGeometry(0.052, 0.062, 0.09, 16);
    portGeo.rotateX(Math.PI / 2);
    for (const [px, pz, ry] of [[-0.42, 0.85, -0.25], [0, 0.94, 0], [0.42, 0.85, 0.25]]) {
      const port = new THREE.Mesh(portGeo, dockMat);
      port.position.set(px, -0.01, pz);
      port.rotation.y = ry;
      chassisGroup.add(port);
    }

    // A) Tapered Stainless-Steel Capacitive Moisture Spike
    const mCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.42, -0.01, 0.88),
      new THREE.Vector3(-0.56, -0.07, 1.15),
      new THREE.Vector3(-0.62, -0.10, 1.42),
    ]);
    const mCable = new THREE.Mesh(new THREE.TubeGeometry(mCurve, 20, 0.022, 10, false), mats.braidedCableMat);
    moistureGroup.add(mCable);

    const mCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.16, 20), dockMat);
    mCollar.rotation.x = Math.PI / 2;
    mCollar.position.set(-0.62, -0.10, 1.50);
    moistureGroup.add(mCollar);

    mRing = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.076, 0.022, 20), haloMat);
    mRing.rotation.x = Math.PI / 2;
    mRing.position.set(-0.62, -0.10, 1.54);
    moistureGroup.add(mRing);

    const spikePts = [
      new THREE.Vector2(0.0, 0.42),
      new THREE.Vector2(0.016, 0.36),
      new THREE.Vector2(0.044, 0.16),
      new THREE.Vector2(0.052, 0.0),
    ];
    const mSpike = new THREE.Mesh(new THREE.LatheGeometry(spikePts, 24), mats.metalMat);
    mSpike.rotation.x = Math.PI / 2;
    mSpike.position.set(-0.62, -0.10, 1.58);
    mSpike.castShadow = true;
    moistureGroup.add(mSpike);
    tagPart(moistureGroup, 'moisture');
    root.add(moistureGroup);

    // B) Adhesive Foil Strain-Strip Pod
    const sCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.01, 0.96),
      new THREE.Vector3(0, -0.08, 1.24),
      new THREE.Vector3(0, -0.11, 1.48),
    ]);
    const sCable = new THREE.Mesh(new THREE.TubeGeometry(sCurve, 18, 0.018, 10, false), mats.braidedCableMat);
    strainGroup.add(sCable);

    const podShape = createRoundedHexShape(0.14, 0.05);
    const podGeo = new THREE.ExtrudeGeometry(podShape, { depth: 0.04, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 3 });
    podGeo.rotateX(Math.PI / 2);
    const sPod = new THREE.Mesh(podGeo, dockMat);
    sPod.position.set(0, -0.08, 1.52);
    strainGroup.add(sPod);

    const sStrip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.014, 0.46), mats.copperMat);
    sStrip.position.set(0, -0.115, 1.78);
    strainGroup.add(sStrip);
    const sFoil = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.018, 0.34), mats.amberBandMat);
    sFoil.position.set(0, -0.112, 1.78);
    strainGroup.add(sFoil);
    tagPart(strainGroup, 'strain');
    root.add(strainGroup);

    // C) Two-Part Crack Caliper Bridge + Phase 2 Acoustic-Emission Piezo Puck
    const cCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.42, -0.01, 0.88),
      new THREE.Vector3(0.56, -0.07, 1.15),
      new THREE.Vector3(0.62, -0.10, 1.42),
    ]);
    const cCable = new THREE.Mesh(new THREE.TubeGeometry(cCurve, 20, 0.02, 10, false), mats.braidedCableMat);
    crackGroup.add(cCable);

    const footGeo = new THREE.CylinderGeometry(0.065, 0.075, 0.07, 18);
    const footL = new THREE.Mesh(footGeo, dockMat);
    footL.position.set(0.48, -0.10, 1.52);
    crackGroup.add(footL);
    const footR = new THREE.Mesh(footGeo, dockMat);
    footR.position.set(0.76, -0.10, 1.52);
    crackGroup.add(footR);

    const caliperRod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.36, 12), mats.metalMat);
    caliperRod.rotation.z = Math.PI / 2;
    caliperRod.position.set(0.62, -0.08, 1.52);
    crackGroup.add(caliperRod);

    const caliperBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.14, 16), mats.copperMat);
    caliperBarrel.rotation.z = Math.PI / 2;
    caliperBarrel.position.set(0.62, -0.08, 1.52);
    crackGroup.add(caliperBarrel);

    // Phase 2 Acoustic-Emission Piezo Disc Puck nestled beside caliper
    const piezoPuck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.05, 24), mats.copperMat);
    piezoPuck.position.set(0.64, -0.11, 1.78);
    crackGroup.add(piezoPuck);
    const piezoTop = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.056, 20), mats.chipMat);
    piezoTop.position.set(0.64, -0.11, 1.78);
    crackGroup.add(piezoTop);
    tagPart(crackGroup, 'crack');
    root.add(crackGroup);
  }

  const parts = {
    chassis: chassisGroup,
    gasket: gasketGroup,
    power: powerGroup,
    pcb: pcbGroup,
    lid: lidGroup,
    halo: haloGroup,
    esp32: espGroup,
    mpu6050: mpuGroup,
    lora: rfFin,
    loraChip: loraInternalGroup,
    solar: solarWafer,
    moisture: moistureGroup,
    strain: strainGroup,
    crack: crackGroup,
  };

  // Clean vertical stack explosion along Z/Y axis
  const explodeOffsets = new Map([
    [chassisGroup, new THREE.Vector3(0, -0.45, 0)],
    [gasketGroup, new THREE.Vector3(0, -0.18, 0)],
    [powerGroup, new THREE.Vector3(0, 0.04, 0)],
    [pcbGroup, new THREE.Vector3(0, 0.30, 0)],
    [haloGroup, new THREE.Vector3(0, 0.62, 0)],
    [lidGroup, new THREE.Vector3(0, 0.88, 0)],
    [moistureGroup, new THREE.Vector3(-0.22, -0.22, 0.32)],
    [strainGroup, new THREE.Vector3(0, -0.22, 0.38)],
    [crackGroup, new THREE.Vector3(0.22, -0.22, 0.32)],
  ]);

  const basePositions = new Map();
  for (const [obj] of explodeOffsets) basePositions.set(obj, obj.position.clone());

  function setExplode(t) {
    for (const [obj, off] of explodeOffsets) {
      obj.position.copy(basePositions.get(obj)).addScaledVector(off, t);
    }
  }

  function setXray(enabled) {
    shellMat.transparent = enabled;
    shellMat.opacity = enabled ? 0.24 : 1.0;
    shellMat.depthWrite = !enabled;
    dockMat.transparent = enabled;
    dockMat.opacity = enabled ? 0.42 : 1.0;
    dockMat.depthWrite = !enabled;
    shellMat.needsUpdate = true;
    dockMat.needsUpdate = true;
  }

  let currentHaloHex = defaultFinish.haloHex;

  function setLedColor(hex, intensity = 3.4) {
    haloMat.color.setHex(hex);
    haloMat.emissive.setHex(hex);
    haloMat.emissiveIntensity = intensity;
  }

  function setFinish(finish) {
    shellMat.color.setHex(finish.shellHex);
    dockMat.color.setHex(finish.baseHex);
    finMat.color.setHex(finish.finHex);
    currentHaloHex = finish.haloHex;
    setLedColor(finish.haloHex, 3.4);
  }

  function setHighlight(partId) {
    const groups = [espGroup, mpuGroup, loraInternalGroup, rfFin, solarWafer, powerGroup, haloRing, moistureGroup, strainGroup, crackGroup];
    for (const g of groups) {
      const match = g.userData.partId === partId;
      g.traverse((m) => {
        if (!m.isMesh || m === haloRing || m === finCrest || m === mRing) return;
        if (!m.userData.origMat) m.userData.origMat = m.material;
        if (match) {
          if (!m.userData.hlMat) {
            m.userData.hlMat = m.userData.origMat.clone();
            m.userData.hlMat.emissive = new THREE.Color(currentHaloHex);
            m.userData.hlMat.emissiveIntensity = 0.52;
          } else {
            m.userData.hlMat.emissive.setHex(currentHaloHex);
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
    setFinish,
    setHighlight,
  };
}

function tagPart(group, partId) {
  group.userData.partId = partId;
  group.traverse((c) => {
    if (c.isMesh) c.userData.partId = partId;
  });
}

/**
 * InfraSkin Hub Beacon Gateway — Sculpted tapered architectural lantern
 * in the exact Bio-Cell design family (no box, no stick antennas).
 */
export function buildGateway(mats) {
  const g = new THREE.Group();

  // CNC Anodized Base Ring
  const baseDock = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.86, 0.18, 48), mats.anodizedMat);
  baseDock.position.y = 0.09;
  baseDock.castShadow = true;
  baseDock.receiveShadow = true;
  g.add(baseDock);

  // Sculpted Lathe body tapering cleanly with soft shoulder bevel
  const bodyPts = [
    new THREE.Vector2(0.74, 0.18),
    new THREE.Vector2(0.78, 0.45),
    new THREE.Vector2(0.72, 1.05),
    new THREE.Vector2(0.62, 1.48),
    new THREE.Vector2(0.56, 1.62),
  ];
  const body = new THREE.Mesh(new THREE.LatheGeometry(bodyPts, 48), mats.enclosureMat);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Brushed aluminium crown collar
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.64, 0.12, 48), mats.anodizedMat);
  crown.position.y = 1.62;
  g.add(crown);

  // 360° Glowing Dual Telemetry Halo Ring around crown waist
  const haloMat = new THREE.MeshStandardMaterial({
    color: COLORS.cyanHex,
    emissive: COLORS.cyanHex,
    emissiveIntensity: 3.6,
  });
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.635, 0.032, 14, 64), haloMat);
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 1.54;
  g.add(halo);

  // Flush sloped curved solar cap
  const solar = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.56, 0.04, 48), mats.solarMat);
  solar.position.y = 1.69;
  g.add(solar);
  const glassCap = new THREE.Mesh(createDomeLathe(0.56, 0.12, 0.02, 40), mats.glassCanopyMat);
  glassCap.position.y = 1.69;
  g.add(glassCap);

  // Twin Sculpted Aero RF Fins on crown (LoRa + 4G MIMO, zero sticks!)
  const finGeo = new THREE.ExtrudeGeometry(createRfFinShape(0.46, 0.34), {
    depth: 0.07,
    bevelEnabled: true,
    bevelSize: 0.02,
    bevelThickness: 0.02,
    bevelSegments: 3,
  });
  finGeo.translate(0, 0, -0.035);
  for (const [fx, fz, ry] of [[-0.22, -0.35, 0.25], [0.22, -0.35, -0.25]]) {
    const fin = new THREE.Mesh(finGeo, mats.darkRubberMat);
    fin.position.set(fx, 1.66, fz);
    fin.rotation.y = ry;
    fin.castShadow = true;
    g.add(fin);
  }

  return { group: g, topAnchor: new THREE.Vector3(0, 1.85, 0) };
}

/**
 * Lightweight Bio-Cell Pebble Node for architectural scenes (8+ nodes at 60fps).
 * Clearly recognizable mini-pebble with anodized dock, 360° glowing halo ring & dorsal fin.
 */
export function createMiniNodeFactory(mats) {
  const dockGeo = new THREE.CylinderGeometry(0.22, 0.25, 0.06, 20);
  const domeGeo = createDomeLathe(0.22, 0.10, 0.02, 20);
  const haloGeo = new THREE.TorusGeometry(0.225, 0.018, 10, 28);
  haloGeo.rotateX(Math.PI / 2);
  const finGeo = new THREE.BoxGeometry(0.03, 0.09, 0.12);

  return function spawnMiniNode(initialStatus = 'green') {
    const group = new THREE.Group();

    const dock = new THREE.Mesh(dockGeo, mats.anodizedMat);
    dock.position.y = -0.03;
    dock.castShadow = true;
    group.add(dock);

    const dome = new THREE.Mesh(domeGeo, mats.enclosureMat);
    dome.position.y = 0.01;
    dome.castShadow = true;
    group.add(dome);

    const fin = new THREE.Mesh(finGeo, mats.darkRubberMat);
    fin.position.set(0.06, 0.09, -0.07);
    group.add(fin);

    const colorHex = initialStatus === 'red' ? COLORS.redHex : initialStatus === 'amber' ? COLORS.statusAmberHex : COLORS.greenHex;
    const ledMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 3.8,
    });
    const led = new THREE.Mesh(haloGeo, ledMat);
    led.position.y = 0.005;
    group.add(led);

    function setStatus(status, intensity = 3.8) {
      const hex = status === 'red' ? COLORS.redHex : status === 'amber' ? COLORS.statusAmberHex : COLORS.greenHex;
      ledMat.color.setHex(hex);
      ledMat.emissive.setHex(hex);
      ledMat.emissiveIntensity = intensity;
    }

    return { group, led, ledMat, setStatus };
  };
}

/**
 * InfraSkin Sentinel Solar Spire — tapered brushed-aluminium mast, sculpted
 * hexagonal MPPT pod, gimbal solar wing, and crowning halo beacon.
 */
export function buildSolarMast(mats) {
  const g = new THREE.Group();

  // Chamfered hex anodized concrete/steel footing
  const footGeo = new THREE.ExtrudeGeometry(createRoundedHexShape(0.55, 0.12), {
    depth: 0.22,
    bevelEnabled: true,
    bevelSize: 0.04,
    bevelThickness: 0.04,
    bevelSegments: 3,
  });
  footGeo.rotateX(Math.PI / 2);
  const footing = new THREE.Mesh(footGeo, mats.anodizedMat);
  footing.position.y = 0.22;
  footing.castShadow = true;
  footing.receiveShadow = true;
  g.add(footing);

  // Tapered brushed-aluminium spire
  const spirePts = [
    new THREE.Vector2(0.11, 0.22),
    new THREE.Vector2(0.085, 1.5),
    new THREE.Vector2(0.062, 3.2),
    new THREE.Vector2(0.055, 3.7),
  ];
  const spire = new THREE.Mesh(new THREE.LatheGeometry(spirePts, 24), mats.metalMat);
  spire.castShadow = true;
  g.add(spire);

  // Sculpted cylindrical-pod MPPT & LiFePO4 battery capsule
  const podPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.24, 0.08),
    new THREE.Vector2(0.27, 0.45),
    new THREE.Vector2(0.24, 0.78),
    new THREE.Vector2(0.0, 0.86),
  ];
  const battPod = new THREE.Mesh(new THREE.LatheGeometry(podPts, 32), mats.enclosureMat);
  battPod.position.set(0, 1.15, 0.22);
  battPod.castShadow = true;
  g.add(battPod);

  const podRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.272, 0.018, 10, 36),
    new THREE.MeshStandardMaterial({ color: COLORS.cyanHex, emissive: COLORS.cyanHex, emissiveIntensity: 3.2 })
  );
  podRing.rotation.x = Math.PI / 2;
  podRing.position.set(0, 1.58, 0.22);
  g.add(podRing);

  // Gimbal-mounted frameless beveled solar wing
  const wingGroup = new THREE.Group();
  wingGroup.position.set(0, 2.65, 0.22);
  wingGroup.rotation.x = 0.52;
  const wingFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.70, 0.045, 6), mats.anodizedMat);
  wingFrame.scale.set(1.25, 1, 0.9);
  wingFrame.castShadow = true;
  wingGroup.add(wingFrame);
  const wingPv = new THREE.Mesh(new THREE.CylinderGeometry(0.63, 0.64, 0.052, 6), mats.solarMat);
  wingPv.scale.set(1.25, 1, 0.9);
  wingGroup.add(wingPv);
  g.add(wingGroup);

  // Crowning Halo Beacon + Integrated Aero Fin (zero wire sticks!)
  const crownPod = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.14, 24), mats.anodizedMat);
  crownPod.position.y = 3.74;
  g.add(crownPod);

  const beaconMat = new THREE.MeshStandardMaterial({
    color: COLORS.cyanHex,
    emissive: COLORS.cyanHex,
    emissiveIntensity: 4.0,
  });
  const beaconHalo = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 12, 32), beaconMat);
  beaconHalo.rotation.x = Math.PI / 2;
  beaconHalo.position.y = 3.76;
  g.add(beaconHalo);

  const apexFin = new THREE.Mesh(createRfFinShape(0.32, 0.24).toString ? new THREE.ExtrudeGeometry(createRfFinShape(0.30, 0.26), { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 3 }) : new THREE.BoxGeometry(0.1, 0.2, 0.1), mats.darkRubberMat);
  apexFin.position.set(0, 3.80, -0.025);
  g.add(apexFin);

  addArchEdges(g, mats.faintEdgeMat, 30);
  return { group: g, beacon: beaconHalo, topAnchor: new THREE.Vector3(0, 3.85, 0) };
}
