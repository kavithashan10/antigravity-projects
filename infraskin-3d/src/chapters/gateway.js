import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { COLORS } from '../constants.js';
import { buildDetailedSensorNode, buildGateway, buildSolarMast } from '../deviceBuilder.js';
import { addArchEdges, createArchitecturalBase } from '../materials.js';
import { createPulseArcSystem } from '../pulseArcs.js';

export function createGatewayChapter(mats) {
  const group = new THREE.Group();

  group.add(createArchitecturalBase(6.4, mats));

  const padMat = new THREE.MeshStandardMaterial({ color: 0x1e2536, roughness: 0.48, metalness: 0.45 });
  const nodePad = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.98, 0.08, 32), padMat);
  nodePad.position.set(-2.25, 0.04, 0.45);
  nodePad.receiveShadow = true;
  group.add(nodePad);

  const gwPad = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.92, 0.08, 32), padMat);
  gwPad.position.set(-0.65, 0.04, 0.2);
  gwPad.receiveShadow = true;
  group.add(gwPad);

  // 1. Bio-Cell Sensor Node
  const node = buildDetailedSensorNode(mats, { withProbes: false });
  node.group.scale.setScalar(0.76);
  node.group.position.set(-2.25, 0.20, 0.45);
  group.add(node.group);

  // 2. Sculpted Hub Beacon Gateway Lantern
  const gw = buildGateway(mats);
  gw.group.scale.setScalar(0.86);
  gw.group.position.set(-0.65, 0.08, 0.2);
  group.add(gw.group);
  const gwTop = gw.topAnchor.clone().multiplyScalar(0.86).add(gw.group.position);

  // 3. Sentinel Solar Spire Mast
  const mast = buildSolarMast(mats);
  mast.group.scale.setScalar(0.82);
  mast.group.position.set(0.55, 0.0, -1.05);
  group.add(mast.group);
  const mastAnchor = mast.topAnchor.clone().multiplyScalar(0.82).add(mast.group.position);

  // 4. Stylized 3D Cloud (ThingSpeak + Node.js)
  const cloudGroup = new THREE.Group();
  cloudGroup.position.set(1.65, 2.35, -0.25);
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xdbe5f4,
    roughness: 0.55,
    metalness: 0.08,
  });
  const puffs = [
    [0, 0, 0, 0.54],
    [-0.46, -0.12, 0.04, 0.40],
    [0.48, -0.10, 0.04, 0.42],
    [0.18, 0.28, -0.04, 0.36],
    [-0.22, 0.24, 0.02, 0.34],
  ];
  for (const [x, y, z, r] of puffs) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), cloudMat);
    m.position.set(x, y, z);
    m.castShadow = true;
    cloudGroup.add(m);
  }
  const cloudBase = new THREE.Mesh(new RoundedBoxGeometry(1.3, 0.38, 0.58, 3, 0.16), cloudMat);
  cloudBase.position.set(0, -0.2, 0);
  cloudGroup.add(cloudBase);
  group.add(cloudGroup);

  // 5. Stylized 3D Smartphone showing Bilingual SMS Alert
  const phoneGroup = new THREE.Group();
  phoneGroup.position.set(2.8, 1.45, 0.45);
  phoneGroup.rotation.y = -0.32;
  const phoneBody = new THREE.Mesh(new RoundedBoxGeometry(1.05, 2.02, 0.12, 3, 0.05), mats.darkRubberMat);
  phoneBody.castShadow = true;
  phoneGroup.add(phoneBody);

  const sc = document.createElement('canvas');
  sc.width = 256;
  sc.height = 512;
  const ctx = sc.getContext('2d');
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, 256, 512);
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(0, 0, 256, 68);
  ctx.fillStyle = '#2CE6FF';
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText('InfraSkin · Alert', 18, 42);

  ctx.fillStyle = '#991B1B';
  ctx.fillRect(16, 88, 224, 152);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('⚠ RED ALERT · SMS', 26, 118);
  ctx.font = '15px sans-serif';
  ctx.fillText('Roof Slab B2: 78%', 26, 148);
  ctx.fillText('Water spray 45s test', 26, 174);
  ctx.fillText('Inspect immediately', 26, 200);

  ctx.fillStyle = '#1E3A2F';
  ctx.fillRect(16, 260, 224, 134);
  ctx.fillStyle = '#34D399';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('Local-Language Dispatch', 26, 290);
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '14px sans-serif';
  ctx.fillText('Hindi + Tamil SMS sent', 26, 318);
  ctx.fillText('Headmaster notified', 26, 344);
  ctx.fillText('7-day trend logged', 26, 370);

  const screenTex = new THREE.CanvasTexture(sc);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.84), new THREE.MeshBasicMaterial({ map: screenTex }));
  screenMesh.position.z = 0.065;
  phoneGroup.add(screenMesh);
  addArchEdges(phoneGroup, mats.faintEdgeMat, 30);
  group.add(phoneGroup);

  // Expanding 1–2 km cyan LoRa rings
  const rangeRings = [];
  for (let i = 0; i < 3; i++) {
    const rMat = new THREE.MeshBasicMaterial({
      color: COLORS.cyanHex,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
    });
    const r = new THREE.Mesh(new THREE.RingGeometry(0.8, 0.88, 48), rMat);
    r.rotation.x = -Math.PI / 2;
    r.position.set(-2.25, 0.06, 0.45);
    group.add(r);
    rangeRings.push({ mesh: r, mat: rMat, phase: i * 0.33 });
  }

  // Pulse arcs: Bio-Cell Node -> Hub Lantern -> Solar Spire -> Cloud -> Phone
  const pulseSystem = createPulseArcSystem(group, [
    { from: new THREE.Vector3(-1.95, 0.65, 0.25), to: gwTop, arcHeight: 0.95, speed: 0.55 },
    { from: gwTop, to: mastAnchor, arcHeight: 0.95, speed: 0.58 },
    { from: mastAnchor, to: new THREE.Vector3(1.55, 2.35, -0.25), arcHeight: 0.7, speed: 0.62 },
    { from: new THREE.Vector3(2.1, 2.25, -0.1), to: new THREE.Vector3(2.62, 1.7, 0.4), arcHeight: 0.6, speed: 0.65 },
  ], COLORS.cyanHex);

  const calloutData = [
    { pos: new THREE.Vector3(-2.25, 1.25, 0.45), text: 'Bio-Cell Node (30s tick)' },
    { pos: new THREE.Vector3(-0.65, 2.25, 0.2), text: 'Hub Beacon (LoRa + 4G)' },
    { pos: new THREE.Vector3(0.55, 3.8, -1.05), text: 'Solar Spire (1–2 km)' },
    { pos: new THREE.Vector3(1.65, 3.15, -0.25), text: 'ThingSpeak + Node.js' },
    { pos: new THREE.Vector3(2.8, 2.68, 0.45), text: 'Local SMS / WhatsApp' },
  ];
  const labels = calloutData.map((c) => {
    const div = document.createElement('div');
    div.className = 'arch-tag';
    div.textContent = c.text;
    const obj = new CSS2DObject(div);
    obj.position.copy(c.pos);
    obj.visible = false;
    group.add(obj);
    return obj;
  });

  function setLabelsVisible(v) {
    for (const l of labels) l.visible = v;
  }

  let elapsed = 0;
  function update(dt, calm) {
    elapsed += dt;
    pulseSystem.update(dt, calm);

    for (const ring of rangeRings) {
      if (!calm) ring.phase = (ring.phase + dt * 0.35) % 1;
      ring.mesh.scale.setScalar(0.5 + ring.phase * 4.0);
      ring.mat.opacity = (1 - ring.phase) * 0.48;
    }

    if (!calm) {
      cloudGroup.position.y = 2.35 + Math.sin(elapsed * 1.1) * 0.08;
      phoneGroup.position.y = 1.45 + Math.cos(elapsed * 1.1) * 0.06;
    }
  }

  return { group, setLabelsVisible, update };
}
