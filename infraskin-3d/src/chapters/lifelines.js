import * as THREE from 'three';
import { COLORS } from '../constants.js';
import { buildGateway, createMiniNodeFactory } from '../deviceBuilder.js';
import { addArchEdges, createArchitecturalBase } from '../materials.js';
import { createPulseArcSystem } from '../pulseArcs.js';

export function createLifelinesChapter(mats, { onAssetUpdate }) {
  const group = new THREE.Group();
  const spawnNode = createMiniNodeFactory(mats);

  // =========================================================
  // 1. RURAL BRIDGE (animated river + truck + vibration spike)
  // =========================================================
  const bridgeGroup = new THREE.Group();
  bridgeGroup.add(createArchitecturalBase(11.2, mats));

  const streamGeo = new THREE.PlaneGeometry(7.2, 15.6, 12, 24);
  streamGeo.rotateX(-Math.PI / 2);
  const waterPos = streamGeo.attributes.position;
  const waterBaseY = new Float32Array(waterPos.count);
  for (let i = 0; i < waterPos.count; i++) waterBaseY[i] = waterPos.getY(i);
  const waterMat = new THREE.MeshStandardMaterial({
    color: COLORS.water,
    roughness: 0.52,
    metalness: 0.06,
    flatShading: true,
    transparent: true,
    opacity: 0.88,
  });
  const stream = new THREE.Mesh(streamGeo, waterMat);
  stream.position.y = 0.08;
  bridgeGroup.add(stream);

  for (const bx of [-6.0, 6.0]) {
    const bank = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.35, 13.6), mats.archGround);
    bank.position.set(bx, 0.68, 0);
    bank.receiveShadow = true;
    addArchEdges(bank, mats.faintEdgeMat);
    bridgeGroup.add(bank);
  }

  for (const px of [-2.2, 2.2]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.7, 3.0), mats.archWallCut);
    pier.position.set(px, 0.85, 0);
    pier.castShadow = true;
    addArchEdges(pier, mats.edgeMat);
    bridgeGroup.add(pier);
  }

  const deckGroup = new THREE.Group();
  deckGroup.position.y = 1.85;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.36, 3.4), mats.archSlab);
  deck.castShadow = true;
  deck.receiveShadow = true;
  deckGroup.add(deck);
  for (const pz of [-1.58, 1.58]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.45, 0.18), mats.archWall);
    rail.position.set(0, 0.4, pz);
    rail.castShadow = true;
    deckGroup.add(rail);
  }
  addArchEdges(deckGroup, mats.edgeMat);
  bridgeGroup.add(deckGroup);

  const roadStrip = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.04, 2.5), mats.roadMat);
  roadStrip.position.set(0, 1.37, 0);
  bridgeGroup.add(roadStrip);

  const gwBPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.1, 10), mats.metalMat);
  gwBPost.position.set(-5.6, 2.35, -3.1);
  bridgeGroup.add(gwBPost);
  const gwB = buildGateway(mats);
  gwB.group.scale.setScalar(0.45);
  gwB.group.position.set(-5.6, 3.4, -3.1);
  bridgeGroup.add(gwB.group);
  const gwBTarget = new THREE.Vector3(-5.6, 4.25, -3.1);

  const bridgeNodePts = [[-2.2, 1.45, 1.58], [0.0, 1.62, 1.58], [2.2, 1.45, 1.58], [0.0, 1.62, -1.58]];
  const bridgeNodes = bridgeNodePts.map((p) => {
    const n = spawnNode('green');
    n.group.position.set(...p);
    bridgeGroup.add(n.group);
    return n;
  });
  const bridgePulses = createPulseArcSystem(
    bridgeGroup,
    bridgeNodePts.map((p, i) => ({ from: new THREE.Vector3(...p), to: gwBTarget, arcHeight: 1.8 + i * 0.2, speed: 0.5 })),
    COLORS.greenHex
  );

  // Cargo Truck
  const truck = new THREE.Group();
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 1.15), mats.amberBandMat);
  chassis.position.y = 0.48;
  chassis.castShadow = true;
  truck.add(chassis);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.72, 1.12), mats.archWall);
  cab.position.set(0.85, 0.85, 0);
  cab.castShadow = true;
  truck.add(cab);
  const cargo = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.85, 1.18), mats.archWallCut);
  cargo.position.set(-0.32, 0.92, 0);
  cargo.castShadow = true;
  truck.add(cargo);
  const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.18, 12);
  wheelGeo.rotateX(Math.PI / 2);
  for (const wx of [-0.65, 0.65]) {
    for (const wz of [-0.56, 0.56]) {
      const w = new THREE.Mesh(wheelGeo, mats.darkRubberMat);
      w.position.set(wx, 0.24, wz);
      truck.add(w);
    }
  }
  addArchEdges(truck, mats.edgeMat);
  truck.position.set(-7.5, 2.05, 0);
  bridgeGroup.add(truck);
  group.add(bridgeGroup);

  // =========================================================
  // 2. PRIMARY RURAL HOSPITAL (clinic + red cross + ICU wing)
  // =========================================================
  const hospitalGroup = new THREE.Group();
  hospitalGroup.add(createArchitecturalBase(10.5, mats));

  const hBody = new THREE.Group();
  const hPlinth = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.3, 6.2), mats.archSlab);
  hPlinth.position.y = 0.15;
  hPlinth.receiveShadow = true;
  hBody.add(hPlinth);

  // Main ward & emergency wing
  const mainWard = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.3, 4.2), mats.archWall);
  mainWard.position.set(-1.1, 1.95, -0.6);
  mainWard.castShadow = true;
  hBody.add(mainWard);

  // Cutaway ICU wing on right with visible columns & load beam
  const icuBack = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.3, 0.24), mats.archWall);
  icuBack.position.set(3.4, 1.95, -2.5);
  hBody.add(icuBack);
  for (const cx of [2.1, 4.6]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.3, 0.3), mats.archWallCut);
    col.position.set(cx, 1.95, 1.35);
    col.castShadow = true;
    hBody.add(col);
  }
  const icuBeam = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.28, 0.32), mats.archWallCut);
  icuBeam.position.set(3.35, 3.45, 1.35);
  hBody.add(icuBeam);

  const hRoof = new THREE.Mesh(new THREE.BoxGeometry(10.3, 0.24, 4.6), mats.archSlab);
  hRoof.position.set(0.1, 3.72, -0.5);
  hRoof.castShadow = true;
  hBody.add(hRoof);

  // Ambulance entrance portico + illuminated Medical Red Cross
  const portico = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.22, 2.2), mats.terracottaMat);
  portico.position.set(-2.2, 2.45, 2.45);
  portico.castShadow = true;
  hBody.add(portico);
  for (const px of [-3.3, -1.1]) {
    const pCol = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.2, 0.24), mats.archWallCut);
    pCol.position.set(px, 1.3, 3.3);
    hBody.add(pCol);
  }

  const crossMat = new THREE.MeshStandardMaterial({
    color: COLORS.redHex,
    emissive: COLORS.redHex,
    emissiveIntensity: 2.2,
  });
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.82, 0.12), crossMat);
  crossV.position.set(-2.2, 3.1, 1.56);
  crossV.userData.noEdges = true;
  hBody.add(crossV);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.24, 0.12), crossMat);
  crossH.position.set(-2.2, 3.1, 1.56);
  crossH.userData.noEdges = true;
  hBody.add(crossH);

  // Hospital windows
  for (const wx of [-3.8, -0.4, 0.9]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.9, 0.08), mats.windowMat);
    win.position.set(wx, 2.0, 1.54);
    hBody.add(win);
  }

  addArchEdges(hBody, mats.edgeMat, 25);
  hospitalGroup.add(hBody);

  const gwH = buildGateway(mats);
  gwH.group.scale.setScalar(0.45);
  gwH.group.position.set(-3.2, 3.85, -1.8);
  hospitalGroup.add(gwH.group);
  const gwHTarget = new THREE.Vector3(-3.2, 4.7, -1.8);

  const hospNodePts = [
    [-3.3, 1.6, 3.45],  // Portico column
    [-0.2, 3.92, 0.8],  // Main ward roof slab
    [2.1, 2.0, 1.52],   // ICU Col
    [3.35, 3.25, 1.52], // ICU Beam (fault target)
    [4.6, 2.0, 1.52],   // ICU Outer col
  ];
  const hospNodes = hospNodePts.map((p) => {
    const n = spawnNode('green');
    n.group.position.set(...p);
    hospitalGroup.add(n.group);
    return n;
  });
  const hospPulses = createPulseArcSystem(
    hospitalGroup,
    hospNodePts.map((p, i) => ({ from: new THREE.Vector3(...p), to: gwHTarget, arcHeight: 1.5 + i * 0.25, speed: 0.45 })),
    COLORS.greenHex
  );
  group.add(hospitalGroup);

  // =========================================================
  // 3. COMMUNITY HALL / APARTMENT BLOCK (3-storey multi-bay)
  // =========================================================
  const hallGroup = new THREE.Group();
  hallGroup.add(createArchitecturalBase(10.5, mats));

  const cBody = new THREE.Group();
  const cPlinth = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.3, 5.8), mats.archSlab);
  cPlinth.position.y = 0.15;
  cPlinth.receiveShadow = true;
  cBody.add(cPlinth);

  const cCore = new THREE.Mesh(new THREE.BoxGeometry(8.6, 6.2, 4.4), mats.archWall);
  cCore.position.set(0, 3.4, -0.4);
  cCore.castShadow = true;
  cBody.add(cCore);

  // Floor balcony ledges + columns
  for (const fy of [2.3, 4.3, 6.45]) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.2, 5.4), mats.terracottaMat);
    slab.position.set(0, fy, 0);
    slab.castShadow = true;
    cBody.add(slab);
  }
  for (const cx of [-4.1, -1.35, 1.35, 4.1]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, 6.3, 0.28), mats.archWallCut);
    col.position.set(cx, 3.3, 2.45);
    col.castShadow = true;
    cBody.add(col);
  }
  // Windows across 3 storeys
  for (const fy of [1.3, 3.3, 5.3]) {
    for (const wx of [-2.8, 0, 2.8]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 0.08), mats.windowMat);
      win.position.set(wx, fy, 1.84);
      cBody.add(win);
    }
  }
  addArchEdges(cBody, mats.edgeMat, 25);
  hallGroup.add(cBody);

  const gwC = buildGateway(mats);
  gwC.group.scale.setScalar(0.45);
  gwC.group.position.set(2.4, 6.55, -1.2);
  hallGroup.add(gwC.group);
  const gwCTarget = new THREE.Vector3(2.4, 7.4, -1.2);

  const hallNodePts = [
    [-4.1, 1.4, 2.62],
    [-1.35, 3.4, 2.62], // Settlement target
    [1.35, 3.4, 2.62],
    [4.1, 1.4, 2.62],
    [-1.5, 6.68, 0.8],
  ];
  const hallNodes = hallNodePts.map((p) => {
    const n = spawnNode('green');
    n.group.position.set(...p);
    hallGroup.add(n.group);
    return n;
  });
  const hallPulses = createPulseArcSystem(
    hallGroup,
    hallNodePts.map((p, i) => ({ from: new THREE.Vector3(...p), to: gwCTarget, arcHeight: 1.4 + i * 0.25, speed: 0.48 })),
    COLORS.greenHex
  );
  group.add(hallGroup);

  // State Management
  let mode = 'bridge'; // 'bridge' | 'hospital' | 'hall'
  let truckX = -7.5;
  let elapsed = 0;
  let lastReport = 0;
  let hospFault = false;
  let hallFault = false;

  function setAsset(nextMode) {
    mode = nextMode;
    bridgeGroup.visible = mode === 'bridge';
    hospitalGroup.visible = mode === 'hospital';
    hallGroup.visible = mode === 'hall';
    emitStatus();
  }

  function triggerAction() {
    if (mode === 'bridge') {
      truckX = -7.8;
    } else if (mode === 'hospital') {
      hospFault = !hospFault;
      icuBeam.position.y = hospFault ? 3.28 : 3.45;
      hospNodes[3].setStatus(hospFault ? 'amber' : 'green', 4.6);
      hospPulses.tracks[3].setColor(hospFault ? COLORS.statusAmberHex : COLORS.greenHex);
    } else {
      hallFault = !hallFault;
      hallNodes[1].setStatus(hallFault ? 'red' : 'green', 4.8);
      hallPulses.tracks[1].setColor(hallFault ? COLORS.redHex : COLORS.greenHex);
    }
    emitStatus();
  }

  function emitStatus() {
    if (mode === 'hospital') {
      onAssetUpdate?.({
        mode,
        metric1: hospFault ? '2.1°' : '0.1°',
        label1: 'ICU Roof Beam Tilt',
        metric2: hospFault ? 'AMBER' : 'GREEN',
        label2: hospFault ? 'Inspect before ward shift' : '5/5 Clinic Nodes Nominal',
        btnLabel: hospFault ? 'Clear Hospital Alert' : 'Simulate ICU Wing Load',
      });
    } else if (mode === 'hall') {
      onAssetUpdate?.({
        mode,
        metric1: hallFault ? '2.9 mm' : '0.1 mm',
        label1: 'Column C2 Settlement',
        metric2: hallFault ? 'RED' : 'GREEN',
        label2: hallFault ? 'Association SMS Sent' : '5/5 Hall Nodes Nominal',
        btnLabel: hallFault ? 'Reset Hall Baseline' : 'Simulate Column Settlement',
      });
    }
  }

  setAsset('bridge');

  function update(dt, calm) {
    elapsed += dt;

    if (mode === 'bridge') {
      if (!calm) {
        for (let i = 0; i < waterPos.count; i++) {
          const x = waterPos.getX(i);
          const z = waterPos.getZ(i);
          waterPos.setY(i, waterBaseY[i] + Math.sin(z * 1.1 + elapsed * 3.0 + x * 0.6) * 0.045);
        }
        waterPos.needsUpdate = true;
        streamGeo.computeVertexNormals();
        truckX += dt * 3.2;
        if (truckX > 8.2) truckX = -8.2;
      } else {
        truckX = 0;
      }
      truck.position.x = truckX;

      const onSpan = Math.max(0, 1 - Math.abs(truckX) / 4.8);
      const vibHz = +(1.2 + onSpan * 11.4).toFixed(1);
      const amp = calm ? 0 : onSpan * 0.035;
      deckGroup.position.y = 1.85 + Math.sin(elapsed * 32) * amp - onSpan * 0.04;
      truck.position.y = 2.05 + Math.sin(elapsed * 32) * amp - onSpan * 0.04;

      const spike = onSpan > 0.45;
      bridgeNodes.forEach((n, i) => {
        n.setStatus(spike ? 'amber' : 'green', spike ? 4.8 : 4.0);
        bridgePulses.tracks[i].setColor(spike ? COLORS.statusAmberHex : COLORS.greenHex);
        bridgePulses.tracks[i].speed = spike ? 0.95 : 0.45;
      });
      bridgePulses.update(dt, calm);

      if (elapsed - lastReport > 0.25) {
        lastReport = elapsed;
        onAssetUpdate?.({
          mode: 'bridge',
          metric1: `${vibHz} Hz`,
          label1: 'Deck Modal Vibration',
          metric2: `${(0.04 + onSpan * 0.48).toFixed(2)} g`,
          label2: 'Peak Axle Load (±16g)',
          btnLabel: 'Cross Heavy Truck',
        });
      }
    } else if (mode === 'hospital') {
      hospPulses.update(dt, calm);
    } else {
      hallPulses.update(dt, calm);
    }
  }

  return { group, setAsset, triggerAction, update };
}
