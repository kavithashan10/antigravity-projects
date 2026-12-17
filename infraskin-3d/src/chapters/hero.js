import * as THREE from 'three';
import { COLORS } from '../constants.js';
import { buildDetailedSensorNode } from '../deviceBuilder.js';

export function createHeroChapter(mats) {
  const group = new THREE.Group();

  const node = buildDetailedSensorNode(mats, { withProbes: true });
  node.group.scale.setScalar(1.32);
  node.group.rotation.set(0.28, -0.55, 0.08);
  group.add(node.group);

  // Dual cyan & amber neural telemetry rings around the hero node
  const halo1Mat = new THREE.MeshBasicMaterial({
    color: COLORS.cyanHex,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
  });
  const halo1 = new THREE.Mesh(new THREE.RingGeometry(1.88, 1.92, 80), halo1Mat);
  halo1.rotation.x = Math.PI / 2 - 0.25;
  group.add(halo1);

  const halo2Mat = new THREE.MeshBasicMaterial({
    color: COLORS.amberHex,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
  });
  const halo2 = new THREE.Mesh(new THREE.RingGeometry(2.42, 2.45, 80), halo2Mat);
  halo2.rotation.set(Math.PI / 3, 0.4, 0.2);
  group.add(halo2);

  // Nervous-system branching dendrites + glowing cyan/amber signal pulses
  const nerveGroup = new THREE.Group();
  const cyanLineMat = new THREE.LineBasicMaterial({ color: COLORS.cyanHex, transparent: true, opacity: 0.42 });
  const amberLineMat = new THREE.LineBasicMaterial({ color: COLORS.amberHex, transparent: true, opacity: 0.36 });
  const beadGeo = new THREE.SphereGeometry(0.058, 10, 8);
  const cyanBeadMat = new THREE.MeshStandardMaterial({
    color: COLORS.cyanHex,
    emissive: COLORS.cyanHex,
    emissiveIntensity: 4.5,
  });
  const amberBeadMat = new THREE.MeshStandardMaterial({
    color: COLORS.amberHex,
    emissive: COLORS.amberHex,
    emissiveIntensity: 4.5,
  });

  const nerves = [];
  const branches = [
    [[0.4, 0.2, 0.1], [1.6, 0.9, -0.5], [2.9, 1.4, -0.9]],
    [[-0.5, 0.1, 0.2], [-1.7, 0.8, 0.6], [-3.0, 1.1, 0.3]],
    [[0.2, -0.3, 0.4], [1.2, -1.0, 1.1], [2.5, -1.5, 1.4]],
    [[-0.3, -0.2, -0.3], [-1.4, -0.9, -0.9], [-2.7, -1.3, -1.2]],
    [[0.0, 0.4, -0.2], [0.4, 1.6, -0.7], [0.9, 2.3, -0.5]],
    [[0.1, -0.4, 0.0], [-0.5, -1.5, 0.4], [-1.1, -2.2, 0.8]],
  ];

  branches.forEach((pts, i) => {
    const isCyan = i % 2 === 0;
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(30));
    nerveGroup.add(new THREE.Line(geo, isCyan ? cyanLineMat : amberLineMat));
    const bead = new THREE.Mesh(beadGeo, isCyan ? cyanBeadMat : amberBeadMat);
    nerveGroup.add(bead);
    nerves.push({ curve, bead, t: (i * 0.19) % 1, speed: 0.38 + (i % 3) * 0.08 });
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
      node.setLedColor(COLORS.greenHex, 4.3 + Math.sin(elapsed * 3.0) * 0.8);
    } else {
      for (const n of nerves) n.curve.getPoint(0.55, n.bead.position);
    }
  }

  return { group, update };
}
