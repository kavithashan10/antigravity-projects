import * as THREE from 'three';
import { COLORS } from '../constants.js';
import { buildDetailedSensorNode } from '../deviceBuilder.js';

export function createHeroChapter(mats) {
  const group = new THREE.Group();

  const node = buildDetailedSensorNode(mats, { withProbes: true });
  node.group.scale.setScalar(1.32);
  node.group.rotation.set(0.28, -0.55, 0.08);
  group.add(node.group);

  // Soft amber halo rings around floating node
  const haloMat = new THREE.MeshBasicMaterial({
    color: COLORS.amberHex,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
  });
  const halo1 = new THREE.Mesh(new THREE.RingGeometry(1.78, 1.82, 72), haloMat);
  halo1.rotation.x = Math.PI / 2 - 0.25;
  group.add(halo1);

  const halo2 = new THREE.Mesh(new THREE.RingGeometry(2.35, 2.38, 72), haloMat.clone());
  halo2.material.opacity = 0.14;
  halo2.rotation.set(Math.PI / 3, 0.4, 0.2);
  group.add(halo2);

  // Faint nervous-system branching lines + travelling neural signal pulses
  const nerveGroup = new THREE.Group();
  const lineMat = new THREE.LineBasicMaterial({
    color: COLORS.amberHex,
    transparent: true,
    opacity: 0.34,
  });
  const beadGeo = new THREE.SphereGeometry(0.055, 10, 8);
  const beadMat = new THREE.MeshStandardMaterial({
    color: COLORS.amberHex,
    emissive: COLORS.amberHex,
    emissiveIntensity: 4.4,
  });

  const nerves = [];
  const branches = [
    [[0.4, 0.2, 0.1], [1.6, 0.9, -0.5], [2.8, 1.4, -0.9]],
    [[-0.5, 0.1, 0.2], [-1.7, 0.8, 0.6], [-2.9, 1.1, 0.3]],
    [[0.2, -0.3, 0.4], [1.2, -1.0, 1.1], [2.4, -1.5, 1.4]],
    [[-0.3, -0.2, -0.3], [-1.4, -0.9, -0.9], [-2.6, -1.3, -1.2]],
    [[0.0, 0.4, -0.2], [0.4, 1.6, -0.7], [0.8, 2.3, -0.5]],
    [[0.1, -0.4, 0.0], [-0.5, -1.5, 0.4], [-1.0, -2.2, 0.8]],
  ];

  branches.forEach((pts, i) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(28));
    nerveGroup.add(new THREE.Line(geo, lineMat));
    const bead = new THREE.Mesh(beadGeo, beadMat);
    nerveGroup.add(bead);
    nerves.push({ curve, bead, t: (i * 0.19) % 1, speed: 0.35 + (i % 3) * 0.08 });
  });
  group.add(nerveGroup);

  let elapsed = 0;
  function update(dt, calm) {
    elapsed += dt;
    if (!calm) {
      node.group.rotation.y = -0.55 + Math.sin(elapsed * 0.45) * 0.35 + elapsed * 0.16;
      node.group.position.y = Math.sin(elapsed * 1.15) * 0.09;
      halo1.rotation.z = elapsed * 0.15;
      halo2.rotation.z = -elapsed * 0.1;
      for (const n of nerves) {
        n.t = ((n.t + dt * n.speed) % 1 + 1) % 1;
        n.curve.getPoint(Math.min(0.9999, Math.max(0, n.t)), n.bead.position);
      }
      // Subtle green breathing LED
      node.setLedColor(COLORS.greenHex, 4.2 + Math.sin(elapsed * 3.0) * 0.8);
    } else {
      for (const n of nerves) n.curve.getPoint(0.55, n.bead.position);
    }
  }

  return { group, update };
}
