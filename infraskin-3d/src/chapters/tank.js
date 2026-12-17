import * as THREE from 'three';
import { COLORS } from '../constants.js';
import { buildGateway, createMiniNodeFactory } from '../deviceBuilder.js';
import { addArchEdges, createArchitecturalBase } from '../materials.js';
import { createPulseArcSystem } from '../pulseArcs.js';

export function createTankChapter(mats, { onStatusChange }) {
  const group = new THREE.Group();
  group.add(createArchitecturalBase(9.0, mats));

  const tankTower = new THREE.Group();
  group.add(tankTower);

  // Foundation plinth
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.35, 24), mats.archSlab);
  plinth.position.y = 0.17;
  plinth.receiveShadow = true;
  tankTower.add(plinth);

  // 6 Concrete Staging Columns + 2 Tiers of Horizontal Bracing
  const legRadius = 2.1;
  const legHeight = 5.0;
  const legs = [];
  const legGeo = new THREE.CylinderGeometry(0.22, 0.25, legHeight, 12);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const x = Math.cos(a) * legRadius;
    const z = Math.sin(a) * legRadius;
    const leg = new THREE.Mesh(legGeo, mats.archWallCut);
    leg.position.set(x, legHeight * 0.5 + 0.35, z);
    leg.castShadow = true;
    tankTower.add(leg);
    legs.push({ mesh: leg, x, z, a });
  }

  // Horizontal bracing rings at y = 2.1 and y = 3.9
  for (const by of [2.1, 3.9]) {
    for (let i = 0; i < 6; i++) {
      const p1 = legs[i];
      const p2 = legs[(i + 1) % 6];
      const dx = p2.x - p1.x;
      const dz = p2.z - p1.z;
      const len = Math.hypot(dx, dz);
      const brace = new THREE.Mesh(new THREE.BoxGeometry(len, 0.22, 0.2), mats.archWallCut);
      brace.position.set((p1.x + p2.x) * 0.5, by, (p1.z + p2.z) * 0.5);
      brace.rotation.y = -Math.atan2(dz, dx);
      brace.castShadow = true;
      tankTower.add(brace);
    }
  }

  // Upper Tank Container (2.5 lakh litre cylindrical bowl + conical roof)
  const bowlGroup = new THREE.Group();
  bowlGroup.position.y = 5.35;
  const ringSlab = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.35, 0.35, 24), mats.archSlab);
  ringSlab.position.y = 0.15;
  bowlGroup.add(ringSlab);

  const bowlWall = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.55, 2.25, 24), mats.archWall);
  bowlWall.position.y = 1.4;
  bowlWall.castShadow = true;
  bowlGroup.add(bowlWall);

  const amberStripe = new THREE.Mesh(new THREE.CylinderGeometry(2.68, 2.68, 0.16, 24), mats.amberBandMat);
  amberStripe.position.y = 1.85;
  bowlGroup.add(amberStripe);

  const roofCone = new THREE.Mesh(new THREE.ConeGeometry(2.72, 0.9, 24), mats.archSlab);
  roofCone.position.y = 2.96;
  roofCone.castShadow = true;
  bowlGroup.add(roofCone);

  tankTower.add(bowlGroup);
  addArchEdges(tankTower, mats.edgeMat, 26);

  // Widening crack mesh on front-most leg (legs[1], angle 60 deg)
  const faultLeg = legs[1];
  const crackGroup = new THREE.Group();
  crackGroup.position.set(faultLeg.x, 2.45, faultLeg.z);
  crackGroup.rotation.y = -faultLeg.a + Math.PI / 2;
  const crackFissure = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.95, 0.48),
    new THREE.MeshBasicMaterial({ color: 0x221d1a })
  );
  crackFissure.scale.x = 0.15;
  crackGroup.add(crackFissure);
  tankTower.add(crackGroup);

  // Hub Beacon Gateway on a small ground pole beside tank
  const gwPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.2, 10), mats.metalMat);
  gwPole.position.set(-4.2, 1.1, 1.5);
  tankTower.add(gwPole);
  const gw = buildGateway(mats);
  gw.group.scale.setScalar(0.44);
  gw.group.position.set(-4.2, 2.2, 1.5);
  group.add(gw.group);
  const gwTarget = new THREE.Vector3(-4.2, 3.0, 1.5);

  // Nodes on legs, bracing joints & tank wall
  const spawnNode = createMiniNodeFactory(mats);
  const nodePositions = [
    [faultLeg.x * 1.12, 2.45, faultLeg.z * 1.12], // Fault leg crack + tilt node
    [legs[0].x * 1.12, 3.9, legs[0].z * 1.12],   // Bracing joint
    [legs[3].x * 1.12, 2.1, legs[3].z * 1.12],   // Opposite leg
    [0, 6.75, 2.68],                              // Tank hoop wall front
    [2.3, 6.75, -1.3],                            // Tank hoop wall rear
  ];

  const nodes = nodePositions.map((p) => {
    const n = spawnNode('green');
    n.group.position.set(...p);
    tankTower.add(n.group);
    return n;
  });

  const pulseSystem = createPulseArcSystem(
    group,
    nodePositions.map((p, i) => ({
      from: new THREE.Vector3(...p),
      to: gwTarget,
      arcHeight: 1.4 + i * 0.25,
      speed: 0.45,
    })),
    COLORS.greenHex
  );

  let faultActive = false;
  let faultTime = 0;

  function triggerLegFault() {
    faultActive = true;
    faultTime = 0;
    onStatusChange?.({ level: 'AMBER', crackMm: '0.8 mm', tiltDeg: '1.1°', message: 'Leg L2 hairline crack widening…' });
  }

  function reset() {
    faultActive = false;
    faultTime = 0;
    crackFissure.scale.x = 0.12;
    bowlGroup.rotation.z = 0;
    bowlGroup.rotation.x = 0;
    nodes.forEach((n, i) => {
      n.setStatus('green', 2.6);
      pulseSystem.tracks[i].setColor(COLORS.greenHex);
    });
    onStatusChange?.({ level: 'GREEN', crackMm: '0.1 mm', tiltDeg: '0.0°', message: '2.5 lakh L tank nominal · 5/5 nodes green' });
  }

  reset();

  function update(dt, calm) {
    pulseSystem.update(dt, calm);

    if (faultActive) {
      faultTime += dt;
      const p = Math.min(1, faultTime / 5.5);
      crackFissure.scale.x = 0.15 + p * 1.3;
      // Subtle structural lean
      bowlGroup.rotation.z = -p * 0.045;
      bowlGroup.rotation.x = p * 0.03;

      if (faultTime < 2.6) {
        nodes[0].setStatus('amber', 3.2);
        pulseSystem.tracks[0].setColor(COLORS.statusAmberHex);
      } else {
        nodes[0].setStatus('red', 3.6);
        nodes[1].setStatus('amber', 3.0);
        pulseSystem.tracks[0].setColor(COLORS.redHex);
        pulseSystem.tracks[1].setColor(COLORS.statusAmberHex);
        if (faultTime < 2.8) {
          onStatusChange?.({
            level: 'RED',
            crackMm: '2.8 mm',
            tiltDeg: '2.6°',
            message: 'CRITICAL: Leg L2 crack + tilt! Drain & evacuate perimeter',
          });
        }
      }
    }
  }

  return { group, triggerLegFault, reset, update };
}
