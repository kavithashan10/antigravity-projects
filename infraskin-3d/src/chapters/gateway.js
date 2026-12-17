import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { COLORS } from '../constants.js';
import { buildDetailedSensorNode, buildGateway } from '../deviceBuilder.js';
import { addArchEdges, createArchitecturalBase } from '../materials.js';
import { createPulseArcSystem } from '../pulseArcs.js';

export function createGatewayChapter(mats) {
  const group = new THREE.Group();

  group.add(createArchitecturalBase(5.8, mats));

  // Crisp slate plinth pads under Node & Gateway
  const padMat = new THREE.MeshStandardMaterial({ color: 0x3b3733, roughness: 0.65, metalness: 0.15 });
  const nodePad = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.02, 0.1, 24), padMat);
  nodePad.position.set(-2.45, 0.05, 0.25);
  nodePad.receiveShadow = true;
  group.add(nodePad);

  const gwPad = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.2, 0.1, 24), padMat);
  gwPad.position.set(-0.55, 0.05, -0.2);
  gwPad.receiveShadow = true;
  group.add(gwPad);

  // 1. Sensor Node on left
  const node = buildDetailedSensorNode(mats, { withProbes: false });
  node.group.scale.setScalar(0.88);
  node.group.position.set(-2.45, 0.36, 0.25);
  group.add(node.group);

  // 2. Gateway in center-left
  const gw = buildGateway(mats);
  gw.group.scale.setScalar(0.92);
  gw.group.position.set(-0.55, 0.48, -0.2);
  group.add(gw.group);

  // 3. Stylized 3D Cloud icon (sculpted warm stone with architectural shading)
  const cloudGroup = new THREE.Group();
  cloudGroup.position.set(1.35, 2.05, -0.35);
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xe3dcd0,
    roughness: 0.72,
    metalness: 0.04,
  });
  const puffs = [
    [0, 0, 0, 0.56],
    [-0.48, -0.12, 0.05, 0.42],
    [0.50, -0.10, 0.04, 0.44],
    [0.18, 0.30, -0.04, 0.38],
    [-0.24, 0.25, 0.02, 0.35],
  ];
  for (const [x, y, z, r] of puffs) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), cloudMat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    cloudGroup.add(m);
  }
  const cloudBase = new THREE.Mesh(new RoundedBoxGeometry(1.36, 0.4, 0.6, 3, 0.18), cloudMat);
  cloudBase.position.set(0, -0.22, 0);
  cloudBase.castShadow = true;
  cloudGroup.add(cloudBase);
  group.add(cloudGroup);

  // 4. Stylized 3D Smartphone on right showing WhatsApp/SMS Alert
  const phoneGroup = new THREE.Group();
  phoneGroup.position.set(2.9, 1.35, 0.45);
  phoneGroup.rotation.y = -0.32;
  const phoneBody = new THREE.Mesh(new RoundedBoxGeometry(1.05, 2.0, 0.12, 3, 0.05), mats.darkRubberMat);
  phoneBody.castShadow = true;
  phoneGroup.add(phoneBody);

  // Screen canvas texture
  const sc = document.createElement('canvas');
  sc.width = 256;
  sc.height = 512;
  const ctx = sc.getContext('2d');
  ctx.fillStyle = '#f6f2ea';
  ctx.fillRect(0, 0, 256, 512);
  ctx.fillStyle = '#2A2724';
  ctx.fillRect(0, 0, 256, 68);
  ctx.fillStyle = '#F4EFE6';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('InfraSkin Alert', 20, 42);

  // Alert bubble
  ctx.fillStyle = '#D9473F';
  ctx.fillRect(16, 94, 224, 152);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('⚠ RED ALERT · SMS', 28, 126);
  ctx.font = '15px sans-serif';
  ctx.fillText('Roof Slab B2: 78%', 28, 156);
  ctx.fillText('Moisture spike (45s)', 28, 180);
  ctx.fillText('Inspect immediately', 28, 204);

  // Local language card
  ctx.fillStyle = '#E3A23B';
  ctx.fillRect(16, 268, 224, 120);
  ctx.fillStyle = '#2A2724';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('Local Language Dispatch', 28, 298);
  ctx.font = '14px sans-serif';
  ctx.fillText('Headmaster notified', 28, 326);
  ctx.fillText('Engineer assigned', 28, 350);

  const screenTex = new THREE.CanvasTexture(sc);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  const screenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 1.82),
    new THREE.MeshBasicMaterial({ map: screenTex })
  );
  screenMesh.position.z = 0.065;
  phoneGroup.add(screenMesh);
  addArchEdges(phoneGroup, mats.faintEdgeMat, 30);
  group.add(phoneGroup);

  // Expanding 1-2 km range rings around the Node -> Gateway link
  const rangeRings = [];
  for (let i = 0; i < 3; i++) {
    const rMat = new THREE.MeshBasicMaterial({
      color: COLORS.amberHex,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
    });
    const r = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.83, 48), rMat);
    r.rotation.x = -Math.PI / 2;
    r.position.set(-2.45, 0.06, 0.25);
    group.add(r);
    rangeRings.push({ mesh: r, mat: rMat, phase: i * 0.33 });
  }

  // Pulse arcs: Node -> Gateway -> Cloud -> Phone
  const pulseSystem = createPulseArcSystem(group, [
    { from: new THREE.Vector3(-2.05, 1.35, 0.2), to: new THREE.Vector3(0.14, 2.35, -0.62), arcHeight: 1.2, speed: 0.55 },
    { from: new THREE.Vector3(0.14, 2.35, -0.62), to: new THREE.Vector3(1.3, 2.05, -0.35), arcHeight: 0.9, speed: 0.6 },
    { from: new THREE.Vector3(1.9, 2.0, -0.2), to: new THREE.Vector3(2.7, 1.65, 0.4), arcHeight: 0.65, speed: 0.65 },
  ], COLORS.amberHex);

  // CSS2D subtle architectural callouts
  const calloutData = [
    { pos: new THREE.Vector3(-2.45, 1.95, 0.25), text: 'Node (LoRa SX1278 · 1–2 km)' },
    { pos: new THREE.Vector3(-0.55, 2.85, -0.2), text: 'Gateway (LoRa + WiFi/4G)' },
    { pos: new THREE.Vector3(1.35, 2.9, -0.35), text: 'ThingSpeak + Node.js' },
    { pos: new THREE.Vector3(2.9, 2.65, 0.45), text: 'Local SMS / WhatsApp' },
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
      const s = 0.5 + ring.phase * 3.8;
      ring.mesh.scale.setScalar(s);
      ring.mat.opacity = (1 - ring.phase) * 0.48;
    }

    if (!calm) {
      cloudGroup.position.y = 2.2 + Math.sin(elapsed * 1.1) * 0.08;
      phoneGroup.position.y = 1.35 + Math.cos(elapsed * 1.1) * 0.06;
    }
  }

  return { group, setLabelsVisible, update };
}
