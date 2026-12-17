import * as THREE from 'three';
import { COLORS } from '../constants.js';
import { buildDetailedSensorNode, buildGateway } from '../deviceBuilder.js';
import { createArchitecturalBase } from '../materials.js';
import { createPulseArcSystem } from '../pulseArcs.js';

export function createTeamChapter(mats) {
  const group = new THREE.Group();
  group.add(createArchitecturalBase(4.0, mats));

  const node = buildDetailedSensorNode(mats, { withProbes: true });
  node.group.scale.setScalar(0.88);
  node.group.position.set(-1.35, 0.55, 0.4);
  node.group.rotation.y = 0.4;
  group.add(node.group);

  const gw = buildGateway(mats);
  gw.group.scale.setScalar(0.88);
  gw.group.position.set(1.35, 0.45, -0.3);
  gw.group.rotation.y = -0.35;
  group.add(gw.group);

  const pulseSystem = createPulseArcSystem(
    group,
    [
      {
        from: new THREE.Vector3(-1.15, 1.35, 0.4),
        to: new THREE.Vector3(2.05, 2.05, -0.7),
        arcHeight: 1.15,
        speed: 0.48,
      },
    ],
    COLORS.greenHex
  );

  let elapsed = 0;
  function update(dt, calm) {
    elapsed += dt;
    pulseSystem.update(dt, calm);
    if (!calm) {
      node.group.position.y = 0.55 + Math.sin(elapsed * 1.4) * 0.05;
      group.rotation.y = Math.sin(elapsed * 0.25) * 0.14;
    }
  }

  return { group, update };
}
