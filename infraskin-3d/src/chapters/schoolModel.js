import * as THREE from 'three';
import { COLORS } from '../constants.js';
import { buildGateway, createMiniNodeFactory } from '../deviceBuilder.js';
import { addArchEdges, createArchitecturalBase } from '../materials.js';
import { createPulseArcSystem } from '../pulseArcs.js';

/**
 * Shared 2-storey Indian government school builder (used by Chapter 5 and Chapter 9).
 */
export function buildSchoolScene(mats, { includeInteractive = true } = {}) {
  const group = new THREE.Group();
  group.add(createArchitecturalBase(12.5, mats));

  const building = new THREE.Group();
  group.add(building);

  // Plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.3, 6.2), mats.archSlab);
  plinth.position.set(0, 0.15, 0);
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  building.add(plinth);

  // Back & side walls (ground & upper floor) — front bays remain cutaway so interior columns & beams are clearly visible
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(11.0, 5.2, 0.28), mats.archWall);
  backWall.position.set(0, 2.9, -2.6);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  building.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 5.2, 4.4), mats.archWall);
  leftWall.position.set(-5.36, 2.9, -0.5);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  building.add(leftWall);

  const rightWing = new THREE.Mesh(new THREE.BoxGeometry(3.2, 5.2, 5.4), mats.archWall);
  rightWing.position.set(3.9, 2.9, -0.1);
  rightWing.castShadow = true;
  rightWing.receiveShadow = true;
  building.add(rightWing);

  // Verandah & classroom structural columns (visible in cutaway!)
  const colGeo = new THREE.BoxGeometry(0.32, 5.2, 0.32);
  const colXs = [-5.2, -2.6, 0.0, 2.3];
  for (const cx of colXs) {
    // Front verandah columns
    const cFront = new THREE.Mesh(colGeo, mats.archWallCut);
    cFront.position.set(cx, 2.9, 2.45);
    cFront.castShadow = true;
    building.add(cFront);

    // Mid-bay interior columns
    const cMid = new THREE.Mesh(colGeo, mats.archWallCut);
    cMid.position.set(cx, 2.9, 0.15);
    cMid.castShadow = true;
    building.add(cMid);
  }

  // First floor slab + beams
  const midSlab = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.22, 5.6), mats.archSlab);
  midSlab.position.set(0, 2.85, 0);
  midSlab.castShadow = true;
  midSlab.receiveShadow = true;
  building.add(midSlab);

  // Deflectable Classroom Beam B1 (center front bay, upper floor) for Load Test
  const beamB1Group = new THREE.Group();
  beamB1Group.position.set(-1.3, 5.18, 1.3);
  const beamB1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.28, 0.34), mats.archWallCut);
  beamB1.castShadow = true;
  beamB1Group.add(beamB1);
  building.add(beamB1Group);

  // Other structural beams
  const beamGeo = new THREE.BoxGeometry(2.6, 0.24, 0.3);
  for (const bx of [-3.9, 1.15]) {
    const bm = new THREE.Mesh(beamGeo, mats.archWallCut);
    bm.position.set(bx, 5.18, 1.3);
    bm.castShadow = true;
    building.add(bm);
  }

  // Roof slab + parapet wall
  const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(11.3, 0.24, 5.75), mats.archSlab);
  roofSlab.position.set(0, 5.45, 0);
  roofSlab.castShadow = true;
  roofSlab.receiveShadow = true;
  building.add(roofSlab);

  const parapetF = new THREE.Mesh(new THREE.BoxGeometry(11.3, 0.55, 0.16), mats.terracottaMat);
  parapetF.position.set(0, 5.82, 2.78);
  building.add(parapetF);
  const parapetB = new THREE.Mesh(new THREE.BoxGeometry(11.3, 0.55, 0.16), mats.terracottaMat);
  parapetB.position.set(0, 5.82, -2.78);
  building.add(parapetB);
  const parapetL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.55, 5.5), mats.terracottaMat);
  parapetL.position.set(-5.57, 5.82, 0);
  building.add(parapetL);
  const parapetR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.55, 5.5), mats.terracottaMat);
  parapetR.position.set(5.57, 5.82, 0);
  building.add(parapetR);

  // Verandah terracotta chhajja (sunshade) bands
  const sunshade1 = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.1, 0.55), mats.terracottaMat);
  sunshade1.position.set(0, 2.95, 2.75);
  building.add(sunshade1);
  const sunshade2 = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.1, 0.55), mats.terracottaMat);
  sunshade2.position.set(0, 5.5, 2.75);
  building.add(sunshade2);

  // Roof water tank
  const tankStand = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.65, 1.5), mats.archWallCut);
  tankStand.position.set(3.8, 5.9, -1.3);
  building.add(tankStand);
  const roofTank = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.3, 20), mats.darkRubberMat);
  roofTank.position.set(3.8, 6.85, -1.3);
  roofTank.castShadow = true;
  building.add(roofTank);

  // Optional cutaway semi-transparent front facade toggle
  const frontGlass = new THREE.Mesh(
    new THREE.BoxGeometry(7.6, 4.9, 0.08),
    new THREE.MeshPhysicalMaterial({
      color: 0xf4efe6,
      transparent: true,
      opacity: 0.14,
      roughness: 0.3,
      depthWrite: false,
    })
  );
  frontGlass.position.set(-1.4, 2.9, 2.45);
  frontGlass.userData.noEdges = true;
  frontGlass.visible = false;
  building.add(frontGlass);

  // Instanced Windows on right wing & back wall
  const winGeo = new THREE.BoxGeometry(0.85, 0.95, 0.08);
  const winCoords = [
    [3.1, 1.65, 2.63], [4.7, 1.65, 2.63],
    [3.1, 4.15, 2.63], [4.7, 4.15, 2.63],
    [-4.0, 1.65, -2.74], [-1.5, 1.65, -2.74], [1.0, 1.65, -2.74],
    [-4.0, 4.15, -2.74], [-1.5, 4.15, -2.74], [1.0, 4.15, -2.74],
  ];
  const winInst = new THREE.InstancedMesh(winGeo, mats.windowMat, winCoords.length);
  const dummy = new THREE.Object3D();
  winCoords.forEach(([x, y, z], i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    winInst.setMatrixAt(i, dummy.matrix);
  });
  winInst.userData.noEdges = true;
  building.add(winInst);

  // Courtyard paving + instanced trees
  const court = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.06, 4.2), mats.roadMat);
  court.position.set(-0.2, 0.03, 5.2);
  court.receiveShadow = true;
  building.add(court);

  const treeCoords = [
    [-7.6, 0, 3.8, 1.05],
    [-7.2, 0, -2.8, 0.9],
    [7.4, 0, 4.2, 1.15],
    [7.8, 0, -2.4, 0.95],
  ];
  const trunkGeo = new THREE.CylinderGeometry(0.14, 0.2, 1.2, 8);
  const crownGeo = new THREE.DodecahedronGeometry(0.95, 1);
  const trunks = new THREE.InstancedMesh(trunkGeo, mats.trunkMat, treeCoords.length);
  const crowns = new THREE.InstancedMesh(crownGeo, mats.foliageMat, treeCoords.length);
  trunks.castShadow = true;
  crowns.castShadow = true;
  treeCoords.forEach(([x, y, z, s], i) => {
    dummy.position.set(x, 0.6 * s, z);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, 1.65 * s, z);
    dummy.scale.set(s, s * 1.1, s);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);
  });
  trunks.userData.noEdges = true;
  crowns.userData.noEdges = true;
  group.add(trunks);
  group.add(crowns);

  addArchEdges(building, mats.edgeMat, 25);

  // 1 Roof Hub Beacon Gateway
  const gw = buildGateway(mats);
  gw.group.scale.setScalar(0.45);
  gw.group.position.set(2.2, 5.58, -1.6);
  group.add(gw.group);
  const gwTarget = new THREE.Vector3(2.2, 6.45, -1.6);

  // 8 Sensor Nodes mounted on columns, beams, joints & roof slab
  const spawnNode = createMiniNodeFactory(mats);
  const nodeSpecs = [
    { id: 'N1', label: 'Col C1 (GF)', pos: [-5.2, 1.7, 2.65] },
    { id: 'N2', label: 'Col C2 (GF)', pos: [-2.6, 1.7, 2.65] },
    { id: 'N3', label: 'Beam B1 (FF)', pos: [-1.3, 5.05, 1.48], onBeam: true },
    { id: 'N4', label: 'Joint J2 (FF)', pos: [0.0, 4.4, 0.35] },
    { id: 'N5', label: 'Roof Slab B2', pos: [-2.2, 5.65, 0.8] },
    { id: 'N6', label: 'Wing Wall E1', pos: [2.4, 3.8, 2.65] },
    { id: 'N7', label: 'Roof Tank Base', pos: [3.2, 5.65, -0.5] },
    { id: 'N8', label: 'Col C4 (FF)', pos: [-5.2, 4.2, 0.35] },
  ];

  const nodes = nodeSpecs.map((spec) => {
    const n = spawnNode('green');
    n.group.position.set(...spec.pos);
    if (spec.onBeam) {
      // Attach directly to beamB1Group so it deflects with the beam!
      n.group.position.set(0, -0.14, 0.22);
      beamB1Group.add(n.group);
    } else {
      group.add(n.group);
    }
    return { ...spec, ...n };
  });

  // Pulse arcs from each node up to the Roof Gateway
  const arcConfigs = nodeSpecs.map((spec, i) => ({
    from: new THREE.Vector3(...spec.pos).add(new THREE.Vector3(0, 0.25, 0)),
    to: gwTarget.clone(),
    arcHeight: 1.3 + (i % 3) * 0.4,
    speed: 0.38 + (i % 4) * 0.06,
  }));
  const pulseSystem = createPulseArcSystem(group, arcConfigs, COLORS.greenHex);

  // Scenario visuals (Load test weight + Monsoon rain + Wet roof patch)
  const scenarioAssets = {
    beamB1Group,
    frontGlass,
    loadBlock: null,
    wetPatch: null,
    rainGroup: null,
    rainDrops: [],
  };

  if (includeInteractive) {
    // Load test block over Classroom Beam B1
    const loadBlock = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.7, 0.75),
      mats.amberBandMat
    );
    loadBlock.position.set(-1.3, 6.2, 1.3);
    loadBlock.visible = false;
    loadBlock.castShadow = true;
    addArchEdges(loadBlock, mats.edgeMat);
    group.add(loadBlock);
    scenarioAssets.loadBlock = loadBlock;

    // Monsoon seepage dark wet patch on Roof Slab B2
    const wetPatch = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.5, 0.05, 28),
      new THREE.MeshStandardMaterial({
        color: 0x294a5e,
        roughness: 0.2,
        transparent: true,
        opacity: 0.86,
      })
    );
    wetPatch.position.set(-2.2, 5.59, 0.8);
    wetPatch.scale.set(0.1, 1, 0.1);
    wetPatch.visible = false;
    group.add(wetPatch);
    scenarioAssets.wetPatch = wetPatch;

    // Monsoon rain streaks
    const rainGroup = new THREE.Group();
    const dropGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.65, 4);
    const dropMat = new THREE.MeshBasicMaterial({
      color: 0x3b6e8c,
      transparent: true,
      opacity: 0.78,
    });
    const drops = [];
    for (let i = 0; i < 60; i++) {
      const d = new THREE.Mesh(dropGeo, dropMat);
      d.position.set(
        -5 + ((i * 1.73) % 10),
        6.0 + ((i * 2.17) % 5.5),
        -2.5 + ((i * 1.31) % 5.2)
      );
      rainGroup.add(d);
      drops.push(d);
    }
    rainGroup.visible = false;
    group.add(rainGroup);
    scenarioAssets.rainGroup = rainGroup;
    scenarioAssets.rainDrops = drops;
  }

  return { group, nodes, pulseSystem, scenarioAssets };
}
