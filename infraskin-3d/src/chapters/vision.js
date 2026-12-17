import * as THREE from 'three';
import { COLORS } from '../constants.js';
import { buildDetailedSensorNode, buildGateway, buildSolarMast } from '../deviceBuilder.js';
import { createArchitecturalBase } from '../materials.js';
import { createPulseArcSystem } from '../pulseArcs.js';

export function createVisionChapter(mats) {
  const group = new THREE.Group();
  group.add(createArchitecturalBase(4.8, mats));

  const node = buildDetailedSensorNode(mats, { withProbes: true });
  node.group.scale.setScalar(0.84);
  node.group.position.set(-1.5, 0.34, 0.72);
  node.group.rotation.y = 0.42;
  group.add(node.group);

  const gw = buildGateway(mats);
  gw.group.scale.setScalar(0.88);
  gw.group.position.set(1.15, 0.08, 0.55);
  gw.group.rotation.y = -0.35;
  group.add(gw.group);
  const gwTop = gw.topAnchor.clone().multiplyScalar(0.88).add(gw.group.position);

  const mast = buildSolarMast(mats);
  mast.group.scale.setScalar(0.86);
  mast.group.position.set(0.05, 0.0, -1.25);
  group.add(mast.group);
  const mastAnchor = mast.topAnchor.clone().multiplyScalar(0.86).add(mast.group.position);

  const pulseSystem = createPulseArcSystem(
    group,
    [
      { from: new THREE.Vector3(-1.15, 0.85, 0.55), to: gwTop, arcHeight: 0.95, speed: 0.48 },
      { from: gwTop, to: mastAnchor, arcHeight: 0.9, speed: 0.52 },
    ],
    COLORS.cyanHex
  );

  let elapsed = 0;
  function update(dt, calm) {
    elapsed += dt;
    pulseSystem.update(dt, calm);
    if (!calm) {
      node.group.position.y = 0.34 + Math.sin(elapsed * 1.4) * 0.04;
      group.rotation.y = Math.sin(elapsed * 0.22) * 0.16;
    }
  }

  return { group, update };
}
