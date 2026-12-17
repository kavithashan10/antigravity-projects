import * as THREE from 'three';
import { COLORS } from '../constants.js';
import { buildGateway, createMiniNodeFactory } from '../deviceBuilder.js';
import { addArchEdges, createArchitecturalBase } from '../materials.js';
import { createPulseArcSystem } from '../pulseArcs.js';

export function createBridgeChapter(mats, { onVibrationUpdate }) {
  const group = new THREE.Group();
  group.add(createArchitecturalBase(11.5, mats));

  // Stream bed + animated water surface
  const streamGeo = new THREE.PlaneGeometry(7.2, 16.0, 12, 24);
  streamGeo.rotateX(-Math.PI / 2);
  const waterPos = streamGeo.attributes.position;
  const waterBaseY = new Float32Array(waterPos.count);
  for (let i = 0; i < waterPos.count; i++) waterBaseY[i] = waterPos.getY(i);

  const waterMat = new THREE.MeshStandardMaterial({
    color: COLORS.water,
    roughness: 0.2,
    metalness: 0.15,
    flatShading: true,
    transparent: true,
    opacity: 0.86,
  });
  const stream = new THREE.Mesh(streamGeo, waterMat);
  stream.position.y = 0.08;
  group.add(stream);

  // River banks (left & right approach earth)
  const bankL = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.35, 14.0), mats.archGround);
  bankL.position.set(-6.2, 0.68, 0);
  bankL.receiveShadow = true;
  addArchEdges(bankL, mats.faintEdgeMat);
  group.add(bankL);

  const bankR = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.35, 14.0), mats.archGround);
  bankR.position.set(6.2, 0.68, 0);
  bankR.receiveShadow = true;
  addArchEdges(bankR, mats.faintEdgeMat);
  group.add(bankR);

  // Concrete piers in stream
  const pierGeo = new THREE.BoxGeometry(0.75, 1.7, 3.0);
  for (const px of [-2.2, 2.2]) {
    const pier = new THREE.Mesh(pierGeo, mats.archWallCut);
    pier.position.set(px, 0.85, 0);
    pier.castShadow = true;
    addArchEdges(pier, mats.edgeMat);
    group.add(pier);
  }

  // Bridge deck + side parapets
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
  group.add(deckGroup);

  // Approach road markings
  const roadStrip = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.04, 2.6), mats.roadMat);
  roadStrip.position.set(0, 1.37, 0);
  group.add(roadStrip);

  // Gateway on riverbank
  const gwPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.2, 10), mats.metalMat);
  gwPost.position.set(-5.8, 2.4, -3.2);
  group.add(gwPost);
  const gw = buildGateway(mats);
  gw.group.scale.setScalar(0.36);
  gw.group.position.set(-5.8, 3.5, -3.2);
  group.add(gw.group);
  const gwTarget = new THREE.Vector3(-5.55, 4.2, -3.35);

  // Sensor nodes under deck & on piers
  const spawnNode = createMiniNodeFactory(mats);
  const nodeConfigs = [
    [-2.2, 1.45, 1.58], // Pier 1
    [0.0, 1.62, 1.58],  // Mid-span soffit
    [2.2, 1.45, 1.58],  // Pier 2
    [0.0, 1.62, -1.58], // Mid-span back
  ];
  const nodes = nodeConfigs.map((p) => {
    const n = spawnNode('green');
    n.group.position.set(...p);
    group.add(n.group);
    return n;
  });

  const pulseSystem = createPulseArcSystem(
    group,
    nodeConfigs.map((p, i) => ({
      from: new THREE.Vector3(...p),
      to: gwTarget,
      arcHeight: 1.8 + i * 0.2,
      speed: 0.5,
    })),
    COLORS.greenHex
  );

  // Low-poly Truck that drives across the bridge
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
  group.add(truck);

  let truckX = -7.5;
  let elapsed = 0;
  let lastReport = 0;

  function sendTruck() {
    truckX = -7.8;
  }

  function update(dt, calm) {
    elapsed += dt;

    // Animate stream ripples
    if (!calm) {
      for (let i = 0; i < waterPos.count; i++) {
        const x = waterPos.getX(i);
        const z = waterPos.getZ(i);
        waterPos.setY(i, waterBaseY[i] + Math.sin(z * 1.1 + elapsed * 3.0 + x * 0.6) * 0.045);
      }
      waterPos.needsUpdate = true;
      streamGeo.computeVertexNormals();
    }

    // Drive truck smoothly across bridge on loop
    if (!calm) {
      truckX += dt * 3.2;
      if (truckX > 8.2) truckX = -8.2;
    } else {
      truckX = 0;
    }
    truck.position.x = truckX;

    // Vibration spike when truck is on the span (-4.5 to +4.5)
    const onSpan = Math.max(0, 1 - Math.abs(truckX) / 4.8);
    const vibHz = +(1.2 + onSpan * 11.4).toFixed(1);
    const amp = calm ? 0 : onSpan * 0.035;
    deckGroup.position.y = 1.85 + Math.sin(elapsed * 32) * amp - onSpan * 0.04;
    truck.position.y = 2.05 + Math.sin(elapsed * 32) * amp - onSpan * 0.04;

    const spike = onSpan > 0.45;
    nodes.forEach((n, i) => {
      n.setStatus(spike ? 'amber' : 'green', spike ? 3.2 : 2.4);
      pulseSystem.tracks[i].setColor(spike ? COLORS.statusAmberHex : COLORS.greenHex);
      pulseSystem.tracks[i].speed = spike ? 0.95 : 0.42;
    });

    pulseSystem.update(dt, calm);

    if (elapsed - lastReport > 0.25) {
      lastReport = elapsed;
      onVibrationUpdate?.({ hz: vibHz, peakG: +(0.04 + onSpan * 0.48).toFixed(2), spike });
    }
  }

  return { group, sendTruck, update };
}
